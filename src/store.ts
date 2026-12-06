import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { merge } from "./merge";
import { pushPull, supabase } from "./sync";

export interface Habit {
  id: string;
  name: string;
  /** Target number of days per month (ignored when `days` is set: the goal is then the scheduled days). */
  goal: number;
  /** First month (YYYY-MM) the habit appears in. Missing = every month. */
  start?: string;
  /** Last month (YYYY-MM) the habit appears in, set when it is stopped. Missing = still running. */
  end?: string;
  /** Weekdays it is scheduled on (0 = Sunday .. 6 = Saturday). Missing = every day. */
  days?: number[];
  /** Last time this habit's settings changed (for sync). */
  updatedAt?: number;
}

export interface Wellness {
  /** 1 (bad) .. 5 (great) */
  mood?: number;
  /** hours of sleep, 0..12 */
  sleep?: number;
  /** Last time this day's entry changed (for sync). */
  t?: number;
}

export interface AppData {
  version: 2;
  habits: Habit[];
  /** date (YYYY-MM-DD) -> ids of habits done that day */
  checks: Record<string, string[]>;
  /** "date|habitId" -> last time that tick was set or cleared (for sync) */
  checkStamps: Record<string, number>;
  wellness: Record<string, Wellness>;
  /** habitId -> time it was permanently deleted (so sync doesn't bring it back) */
  deleted: Record<string, number>;
  updatedAt: number;
  /** True until the first edit on a fresh install: its sample habits never mix into synced data. */
  pristine?: boolean;
}

const KEY = "hobits-data-v1";

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const stampKey = (date: string, habitId: string) => `${date}|${habitId}`;

function starter(): AppData {
  const names: [string, number][] = [
    ["شرب الماء", 30],
    ["الرياضة", 16],
    ["القراءة", 20],
    ["التأمل", 20],
    ["النوم مبكراً", 20],
    ["العمل العميق", 15],
    ["المشي في الخارج", 20],
    ["الأكل الصحي", 25],
  ];
  return {
    version: 2,
    habits: names.map(([name, goal]) => ({ id: uid(), name, goal, updatedAt: 0 })),
    checks: {},
    checkStamps: {},
    wellness: {},
    deleted: {},
    updatedAt: 0,
    pristine: true,
  };
}

/** Brings data from any older version (or a backup file) up to the current shape. */
export function upgrade(raw: Partial<AppData> & { habits: Habit[] }): AppData {
  const checks = raw.checks ?? {};
  const checkStamps = { ...raw.checkStamps };
  const t = raw.updatedAt ?? 0;
  for (const [date, ids] of Object.entries(checks))
    for (const id of ids) checkStamps[stampKey(date, id)] ??= t;
  return {
    version: 2,
    habits: raw.habits,
    checks,
    checkStamps,
    wellness: raw.wellness ?? {},
    deleted: raw.deleted ?? {},
    updatedAt: t,
    pristine: raw.pristine,
  };
}

/** Checks that an imported backup file has the shape the app expects. */
export function parseBackup(text: string): AppData | null {
  try {
    const d = JSON.parse(text);
    const ok =
      d &&
      Array.isArray(d.habits) &&
      d.habits.every((h: Habit) => typeof h.id === "string" && typeof h.name === "string") &&
      d.checks &&
      typeof d.checks === "object";
    return ok ? upgrade({ ...d, pristine: false }) : null;
  } catch {
    return null;
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return upgrade(JSON.parse(raw));
  } catch {
    /* corrupted storage: fall through to starter data */
  }
  return starter();
}

export type SyncStatus = "off" | "signed-out" | "syncing" | "ok" | "offline" | "error";
export interface SyncState {
  status: SyncStatus;
  email?: string;
  lastSync?: number;
  error?: string;
}

export function useAppData() {
  const [data, setData] = useState<AppData>(load);
  const [sync, setSync] = useState<SyncState>({ status: supabase ? "signed-out" : "off" });

  const dataRef = useRef(data);
  dataRef.current = data;
  const sessionRef = useRef<Session | null>(null);
  const running = useRef(false);
  const again = useRef(false);
  const debounce = useRef<number | undefined>(undefined);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(data));
  }, [data]);

  /** Pull the cloud copy, merge, push the result. Safe to call any time; calls never overlap. */
  const runSync = async () => {
    const session = sessionRef.current;
    if (!supabase || !session) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    setSync((s) => ({ ...s, status: "syncing" }));
    try {
      const merged = await pushPull(dataRef.current, session.user.id);
      // Merge again with the latest local state, in case something was ticked while we were online.
      setData((prev) => merge(prev, merged));
      setSync({ status: "ok", email: session.user.email, lastSync: Date.now() });
    } catch (e) {
      setSync({
        status: navigator.onLine ? "error" : "offline",
        email: session.user.email,
        error: e instanceof Error ? e.message : String(e),
      });
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        runSync();
      }
    }
  };
  const runSyncRef = useRef(runSync);
  runSyncRef.current = runSync;
  const syncSoon = () => {
    clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => runSyncRef.current(), 1200);
  };

  // Sign-in state, plus syncing on start, on focus, when back online, every minute,
  // and immediately when another device changes the cloud copy.
  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    let channel: ReturnType<typeof sb.channel> | null = null;

    const onSession = (session: Session | null) => {
      sessionRef.current = session;
      if (channel) sb.removeChannel(channel);
      channel = null;
      if (!session) {
        setSync({ status: "signed-out" });
        return;
      }
      setSync((s) => ({ ...s, email: session.user.email }));
      channel = sb
        .channel(`app_state:${session.user.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "app_state", filter: `user_id=eq.${session.user.id}` },
          () => runSyncRef.current(),
        )
        .subscribe();
      runSyncRef.current();
    };

    sb.auth.getSession().then(({ data: { session } }) => onSession(session));
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") onSession(session);
      else sessionRef.current = session; // token refresh: keep the fresh token
    });

    const kick = () => document.visibilityState === "visible" && runSyncRef.current();
    window.addEventListener("focus", kick);
    window.addEventListener("online", kick);
    document.addEventListener("visibilitychange", kick);
    const every = window.setInterval(kick, 60_000);
    return () => {
      sub.subscription.unsubscribe();
      if (channel) sb.removeChannel(channel);
      window.removeEventListener("focus", kick);
      window.removeEventListener("online", kick);
      document.removeEventListener("visibilitychange", kick);
      clearInterval(every);
    };
  }, []);

  /** Every user edit goes through here: it marks the data as touched and schedules a sync. */
  const update = (fn: (d: AppData, now: number) => AppData) => {
    setData((d) => {
      const now = Date.now();
      return { ...fn(d, now), updatedAt: now, pristine: false };
    });
    syncSoon();
  };

  return {
    data,
    sync,
    toggle(date: string, habitId: string) {
      update((d, now) => {
        const cur = d.checks[date] ?? [];
        const next = cur.includes(habitId) ? cur.filter((h) => h !== habitId) : [...cur, habitId];
        return {
          ...d,
          checks: { ...d.checks, [date]: next },
          checkStamps: { ...d.checkStamps, [stampKey(date, habitId)]: now },
        };
      });
    },
    /** `start` = the month (YYYY-MM) it was added in, so it doesn't show up in earlier months. */
    addHabit(name: string, goal: number, start: string) {
      update((d, now) => ({ ...d, habits: [...d.habits, { id: uid(), name, goal, start, updatedAt: now }] }));
    },
    /** Replaces everything with an imported backup. The backup wins over the cloud copy too. */
    replaceAll(next: AppData) {
      update((d, now) => {
        const checkStamps: Record<string, number> = {};
        for (const k of Object.keys(d.checkStamps)) checkStamps[k] = now;
        for (const [date, ids] of Object.entries(next.checks)) for (const id of ids) checkStamps[stampKey(date, id)] = now;
        const deleted = { ...next.deleted };
        for (const h of d.habits) if (!next.habits.some((x) => x.id === h.id)) deleted[h.id] = now;
        return {
          ...next,
          habits: next.habits.map((h) => ({ ...h, updatedAt: now })),
          wellness: Object.fromEntries(Object.entries(next.wellness).map(([k, w]) => [k, { ...w, t: now }])),
          checkStamps,
          deleted,
        };
      });
    },
    editHabit(id: string, patch: Partial<Omit<Habit, "id">>) {
      update((d, now) => ({
        ...d,
        habits: d.habits.map((h) => (h.id === id ? { ...h, ...patch, updatedAt: now } : h)),
      }));
    },
    /** Permanently deletes the habit and all its ticks, on every device. */
    removeHabit(id: string) {
      update((d, now) => ({
        ...d,
        habits: d.habits.filter((h) => h.id !== id),
        checks: Object.fromEntries(Object.entries(d.checks).map(([k, v]) => [k, v.filter((x) => x !== id)])),
        checkStamps: Object.fromEntries(Object.entries(d.checkStamps).filter(([k]) => !k.endsWith(`|${id}`))),
        deleted: { ...d.deleted, [id]: now },
      }));
    },
    setWellness(date: string, patch: Omit<Wellness, "t">) {
      update((d, now) => ({
        ...d,
        wellness: { ...d.wellness, [date]: { ...d.wellness[date], ...patch, t: now } },
      }));
    },
    syncNow: () => runSyncRef.current(),
  };
}

export type Store = ReturnType<typeof useAppData>;

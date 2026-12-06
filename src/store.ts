import { useEffect, useState } from "react";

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
}

export interface Wellness {
  /** 1 (bad) .. 5 (great) */
  mood?: number;
  /** hours of sleep, 0..12 */
  sleep?: number;
}

export interface AppData {
  version: 1;
  habits: Habit[];
  /** date (YYYY-MM-DD) -> ids of habits done that day */
  checks: Record<string, string[]>;
  wellness: Record<string, Wellness>;
  updatedAt: number;
}

const KEY = "hobits-data-v1";

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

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
    version: 1,
    habits: names.map(([name, goal]) => ({ id: uid(), name, goal })),
    checks: {},
    wellness: {},
    updatedAt: Date.now(),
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
    if (!ok) return null;
    return { version: 1, habits: d.habits, checks: d.checks, wellness: d.wellness ?? {}, updatedAt: Date.now() };
  } catch {
    return null;
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as AppData;
      return { ...d, wellness: d.wellness ?? {} };
    }
  } catch {
    /* corrupted storage: fall through to starter data */
  }
  return starter();
}

export function useAppData() {
  const [data, setData] = useState<AppData>(load);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(data));
  }, [data]);

  const update = (fn: (d: AppData) => AppData) =>
    setData((d) => ({ ...fn(d), updatedAt: Date.now() }));

  return {
    data,
    toggle(date: string, habitId: string) {
      update((d) => {
        const cur = d.checks[date] ?? [];
        const next = cur.includes(habitId) ? cur.filter((h) => h !== habitId) : [...cur, habitId];
        return { ...d, checks: { ...d.checks, [date]: next } };
      });
    },
    /** `start` = the month (YYYY-MM) it was added in, so it doesn't show up in earlier months. */
    addHabit(name: string, goal: number, start: string) {
      update((d) => ({ ...d, habits: [...d.habits, { id: uid(), name, goal, start }] }));
    },
    replaceAll(next: AppData) {
      update(() => next);
    },
    editHabit(id: string, patch: Partial<Omit<Habit, "id">>) {
      update((d) => ({ ...d, habits: d.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
    },
    /** Permanently deletes the habit and all its ticks. */
    removeHabit(id: string) {
      update((d) => ({
        ...d,
        habits: d.habits.filter((h) => h.id !== id),
        checks: Object.fromEntries(Object.entries(d.checks).map(([k, v]) => [k, v.filter((x) => x !== id)])),
      }));
    },
    setWellness(date: string, patch: Wellness) {
      update((d) => ({ ...d, wellness: { ...d.wellness, [date]: { ...d.wellness[date], ...patch } } }));
    },
  };
}

export type Store = ReturnType<typeof useAppData>;

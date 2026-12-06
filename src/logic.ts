import type { AppData, Habit } from "./store";

export const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const fromIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const WEEKDAYS = ["ح", "ن", "ث", "ر", "خ", "ج", "س"]; // Sun..Sat
export const WEEKDAYS_MID = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

export const MONTHS = Array.from({ length: 12 }, (_, m) =>
  new Intl.DateTimeFormat("ar-u-nu-latn", { month: "long" }).format(new Date(2026, m, 1)),
);

export interface MonthInfo {
  year: number;
  month: number;
  /** YYYY-MM */
  key: string;
  days: Date[];
  total: number;
  todayIso: string;
}

export function monthInfo(year: number, month: number, today = new Date()): MonthInfo {
  const total = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: total }, (_, i) => new Date(year, month, i + 1));
  return { year, month, key: `${year}-${pad(month + 1)}`, days, total, todayIso: iso(today) };
}

/** Week 1 = days 1-7, week 2 = 8-14, ... week 5 = 29-31. */
export function weeksOf(mi: MonthInfo) {
  const weeks: Date[][] = [];
  mi.days.forEach((d, i) => (weeks[Math.floor(i / 7)] ??= []).push(d));
  return weeks;
}

/** Is the habit shown in this month (between its start month and the month it was stopped)? */
export const activeIn = (h: Habit, mk: string) => (!h.start || h.start <= mk) && (!h.end || mk <= h.end);
export const isDaily = (h: Habit) => !h.days || h.days.length === 0 || h.days.length === 7;
export const scheduledOn = (h: Habit, d: Date) => isDaily(h) || h.days!.includes(d.getDay());
/** Counts toward stats on this date: active that month and scheduled that weekday. */
const countsOn = (h: Habit, d: Date) => activeIn(h, monthKey(d)) && scheduledOn(h, d);

export const visibleHabits = (data: AppData, mi: MonthInfo) => data.habits.filter((h) => activeIn(h, mi.key));

export const isDone = (data: AppData, date: string, habitId: string) =>
  (data.checks[date] ?? []).includes(habitId);

/** [ticked, scheduled] habit counts for one day. */
export function dayCounts(data: AppData, d: Date): [number, number] {
  const ids = new Set(data.checks[iso(d)] ?? []);
  let done = 0;
  let due = 0;
  for (const h of data.habits) {
    if (!countsOn(h, d)) continue;
    due++;
    if (ids.has(h.id)) done++;
  }
  return [done, due];
}

/** Share of the day's scheduled habits that were ticked, 0..100. */
export function dailyPct(data: AppData, d: Date) {
  const [done, due] = dayCounts(data, d);
  return due ? Math.round((done / due) * 100) : 0;
}

/** Share of all scheduled ticks in a week, 0..100 (future days count as not done). */
export function weekPct(data: AppData, week: Date[]) {
  let done = 0;
  let due = 0;
  for (const d of week) {
    const [a, b] = dayCounts(data, d);
    done += a;
    due += b;
  }
  return due ? Math.round((done / due) * 100) : 0;
}

/* ---------- "so far" rates: fair comparison between a finished month and the current one ---------- */

const pctOf = (done: number, due: number) => (due ? Math.round((done / due) * 100) : null);

/** First day anything was ticked. Days before it aren't counted in rates (tracking hadn't started). */
const startCache = new WeakMap<object, string | null>();
export function trackingStart(data: AppData) {
  if (startCache.has(data.checks)) return startCache.get(data.checks)!;
  let first: string | null = null;
  for (const [k, v] of Object.entries(data.checks)) if (v.length && (!first || k < first)) first = k;
  startCache.set(data.checks, first);
  return first;
}
/** Is this day inside the tracked period (from the first tick up to today)? */
export const tracked = (data: AppData, key: string, todayIso: string) => {
  const s = trackingStart(data);
  return s !== null && key >= s && key <= todayIso;
};
const elapsedDays = (data: AppData, mi: MonthInfo) => {
  const s = trackingStart(data);
  return s === null ? [] : mi.days.filter((d) => iso(d) >= s && iso(d) <= mi.todayIso);
};

/** Share of a habit's scheduled days ticked, up to today. null = no scheduled days yet. */
export function habitRate(data: AppData, h: Habit, mi: MonthInfo) {
  if (!activeIn(h, mi.key)) return null;
  const due = elapsedDays(data, mi).filter((d) => scheduledOn(h, d));
  return pctOf(due.filter((d) => isDone(data, iso(d), h.id)).length, due.length);
}

/** Share of all scheduled ticks in the month, up to today. null = nothing scheduled yet. */
export function monthRate(data: AppData, mi: MonthInfo) {
  let done = 0;
  let due = 0;
  for (const d of elapsedDays(data, mi)) {
    const [a, b] = dayCounts(data, d);
    done += a;
    due += b;
  }
  return pctOf(done, due);
}

export function prevMonth(mi: MonthInfo, today = new Date()) {
  const d = new Date(mi.year, mi.month - 1, 1);
  return monthInfo(d.getFullYear(), d.getMonth(), today);
}

/** Difference in points between two rates, or null if either is missing. */
export const delta = (now: number | null, before: number | null) =>
  now === null || before === null ? null : now - before;

/** Average daily completion per weekday (0 = Sunday) across a year, up to today. */
export function weekdayRates(data: AppData, year: number, todayIso: string) {
  const done = Array(7).fill(0);
  const due = Array(7).fill(0);
  for (let d = new Date(year, 0, 1); d.getFullYear() === year && iso(d) <= todayIso; d.setDate(d.getDate() + 1)) {
    if (!tracked(data, iso(d), todayIso)) continue;
    const [a, b] = dayCounts(data, d);
    done[d.getDay()] += a;
    due[d.getDay()] += b;
  }
  return done.map((n, i) => pctOf(n, due[i]));
}

/**
 * Current and best streak, counted in scheduled days only (an unscheduled day never breaks it).
 * Today not ticked yet doesn't break the current streak.
 */
export function streaks(data: AppData, h: Habit, todayIso: string) {
  const ticks = Object.keys(data.checks)
    .filter((k) => data.checks[k].includes(h.id))
    .sort();
  if (!ticks.length) return { current: 0, best: 0 };
  let run = 0;
  let best = 0;
  for (let d = fromIso(ticks[0]); iso(d) <= todayIso; d.setDate(d.getDate() + 1)) {
    if (!scheduledOn(h, d)) continue;
    const key = iso(d);
    if (isDone(data, key, h.id)) best = Math.max(best, ++run);
    else if (key !== todayIso) run = 0;
  }
  return { current: run, best };
}

export interface HabitStat {
  habit: Habit;
  goal: number;
  actual: number;
  left: number;
  pct: number;
  current: number;
  best: number;
}

export function habitStats(data: AppData, mi: MonthInfo): HabitStat[] {
  return visibleHabits(data, mi).map((habit) => {
    const due = mi.days.filter((d) => scheduledOn(habit, d));
    const goal = isDaily(habit) ? Math.min(habit.goal, mi.total) : due.length;
    const actual = due.filter((d) => isDone(data, iso(d), habit.id)).length;
    const pct = goal ? Math.min(100, Math.round((actual / goal) * 100)) : 0;
    return { habit, goal, actual, left: Math.max(0, goal - actual), pct, ...streaks(data, habit, mi.todayIso) };
  });
}

export function totals(stats: HabitStat[]) {
  const goal = stats.reduce((s, x) => s + x.goal, 0);
  const done = stats.reduce((s, x) => s + Math.min(x.actual, x.goal), 0);
  return { goal, done, left: goal - done, pct: goal ? Math.round((done / goal) * 100) : 0 };
}

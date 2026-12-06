import type { AppData, Habit, Wellness } from "./store";

/**
 * Merges two copies of the app data (this device and the cloud) without losing edits made
 * on either side, even offline. Every piece carries its own "last changed" time and the newer
 * one wins, piece by piece:
 *  - each tick (date + habit) via `checkStamps`
 *  - each habit via `habit.updatedAt`; a deleted habit (in `deleted`) stays deleted
 *  - each day's mood/sleep via `wellness[date].t`
 */
export function merge(local: AppData, remote: AppData | null): AppData {
  if (!remote || (local.pristine && remote.pristine)) return local;
  // A fresh install that was never touched must not mix its sample habits into real data.
  if (local.pristine) return { ...remote, pristine: false };
  if (remote.pristine) return { ...local, pristine: false };

  const deleted: Record<string, number> = { ...remote.deleted };
  for (const [id, t] of Object.entries(local.deleted)) deleted[id] = Math.max(t, deleted[id] ?? 0);

  // Habits: the cloud's order first (so devices converge instead of re-ordering each other),
  // then habits only this device has. For a habit on both sides, the newer edit wins.
  const byId = new Map<string, Habit>();
  for (const h of remote.habits) byId.set(h.id, h);
  const order = remote.habits.map((h) => h.id);
  for (const h of local.habits) {
    const r = byId.get(h.id);
    byId.set(h.id, r && (r.updatedAt ?? 0) > (h.updatedAt ?? 0) ? r : h);
    if (!r) order.push(h.id);
  }
  const habits = order.filter((id) => !(id in deleted)).map((id) => byId.get(id)!);

  // Ticks: per (date, habit), the side that changed it last decides whether it's ticked.
  const checkStamps: Record<string, number> = {};
  const checks: Record<string, string[]> = {};
  const has = (d: AppData, date: string, id: string) => (d.checks[date] ?? []).includes(id);
  const keys = new Set([...Object.keys(local.checkStamps), ...Object.keys(remote.checkStamps)]);
  for (const key of keys) {
    const [date, id] = key.split("|");
    if (id in deleted) continue;
    const tl = local.checkStamps[key] ?? -1;
    const tr = remote.checkStamps[key] ?? -1;
    const winner = tr > tl ? remote : local;
    checkStamps[key] = Math.max(tl, tr);
    if (has(winner, date, id)) (checks[date] ??= []).push(id);
  }

  // Mood/sleep: per day, newer entry wins.
  const wellness: Record<string, Wellness> = { ...remote.wellness };
  for (const [date, w] of Object.entries(local.wellness)) {
    const r = wellness[date];
    if (!r || (w.t ?? 0) >= (r.t ?? 0)) wellness[date] = w;
  }

  return {
    version: 2,
    habits,
    checks,
    checkStamps,
    wellness,
    deleted,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
  };
}

/** JSON with sorted keys, so two equal documents always produce the same string. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v);
}

/** Order inside each day's tick list doesn't matter; sort it so comparisons are stable. */
export function normalize(d: AppData): AppData {
  const checks: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(d.checks)) if (v.length) checks[k] = [...v].sort();
  return { ...d, checks };
}

export const sameData = (a: AppData, b: AppData) =>
  stableStringify(normalize({ ...a, pristine: undefined })) === stableStringify(normalize({ ...b, pristine: undefined }));

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";
import { merge, sameData } from "./merge";
import { upgrade, type AppData } from "./store";

export const supabase =
  SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;

/**
 * One sync round: read the cloud copy, merge it with this device's copy, and write the result
 * back only if it changed. The write only succeeds if nobody else wrote in between (version
 * check); otherwise it starts over, so two devices syncing at once can't erase each other.
 */
export async function pushPull(local: AppData, userId: string): Promise<AppData> {
  if (!supabase) return local;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: row, error } = await supabase
      .from("app_state")
      .select("data, version")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;

    const remote = row ? upgrade(row.data) : null;
    const merged = merge(local, remote);
    if (!remote && local.pristine) return local; // nothing real to upload yet
    if (remote && sameData(merged, remote)) return merged;

    const payload = { ...merged, pristine: undefined };
    if (!row) {
      const { error: e } = await supabase.from("app_state").insert({ user_id: userId, data: payload, version: 1 });
      if (!e) return merged;
      if (e.code === "23505") continue; // another device created it first: merge with theirs
      throw e;
    }
    const { data: written, error: e } = await supabase
      .from("app_state")
      .update({ data: payload, version: row.version + 1, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("version", row.version)
      .select("version");
    if (e) throw e;
    if (written?.length) return merged;
    // Someone else wrote in between: loop, re-read and merge again.
  }
  throw new Error("تعذّرت المزامنة بسبب تعديلات متزامنة، ستُعاد المحاولة.");
}

export async function signIn(email: string, password: string) {
  if (!supabase) return "المزامنة غير مفعّلة";
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? arabicAuthError(error.message) : null;
}

export async function signUp(email: string, password: string) {
  if (!supabase) return "المزامنة غير مفعّلة";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: location.origin + location.pathname },
  });
  if (error) return arabicAuthError(error.message);
  return data.session ? null : "confirm";
}

export async function signOut() {
  await supabase?.auth.signOut();
}

function arabicAuthError(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "البريد أو كلمة المرور غير صحيحة.";
  if (m.includes("not confirmed")) return "لم تؤكّد بريدك بعد. افتح رسالة التأكيد في بريدك أولاً.";
  if (m.includes("already registered")) return "هذا البريد مسجّل مسبقاً، استخدم «دخول».";
  if (m.includes("password")) return "كلمة المرور قصيرة أو ضعيفة (6 أحرف على الأقل).";
  if (m.includes("fetch") || m.includes("network")) return "لا يوجد اتصال بالإنترنت.";
  return msg;
}

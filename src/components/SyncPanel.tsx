import { useEffect, useState } from "react";
import { Cloud, CloudOff, LogOut, RefreshCw, X } from "lucide-react";
import type { Store, SyncState } from "../store";
import { signIn, signOut, signUp } from "../sync";

const LABEL: Record<SyncState["status"], string> = {
  off: "",
  "signed-out": "غير مفعّلة",
  syncing: "جارٍ المزامنة…",
  ok: "متزامن",
  offline: "بدون إنترنت، ستُرفع التعديلات لاحقاً",
  error: "خطأ في المزامنة",
};

/** Small sync status line in the settings column, and the sign-in dialog. */
export function SyncPanel({ store }: { store: Store }) {
  const { sync } = store;
  const [open, setOpen] = useState(false);
  if (sync.status === "off") return null;

  if (sync.status === "signed-out")
    return (
      <>
        <button className="sync-btn" onClick={() => setOpen(true)}>
          <Cloud size={14} /> مزامنة الأجهزة
        </button>
        {open && <SignIn onClose={() => setOpen(false)} />}
      </>
    );

  const bad = sync.status === "error" || sync.status === "offline";
  return (
    <div className={`sync-state ${bad ? "bad" : ""}`}>
      <button className="sync-line" onClick={store.syncNow} title={sync.error ?? "مزامنة الآن"}>
        {bad ? <CloudOff size={14} /> : <RefreshCw size={13} className={sync.status === "syncing" ? "spin" : ""} />}
        <span>{LABEL[sync.status]}</span>
        {sync.status === "ok" && sync.lastSync && <Ago t={sync.lastSync} />}
      </button>
      <div className="sync-user">
        <span title={sync.email}>{sync.email}</span>
        <button title="تسجيل الخروج من المزامنة على هذا الجهاز" onClick={() => confirm("تسجيل الخروج؟ بياناتك تبقى على هذا الجهاز.") && signOut()}>
          <LogOut size={12} />
        </button>
      </div>
    </div>
  );
}

function Ago({ t }: { t: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(i);
  }, []);
  const min = Math.floor((Date.now() - t) / 60_000);
  return <span className="ago">· {min < 1 ? "الآن" : `قبل ${min} د`}</span>;
}

function SignIn({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);

  const go = async (kind: "in" | "up") => {
    if (!email.trim() || password.length < 6) {
      setMsg({ text: "اكتب بريدك وكلمة مرور من 6 أحرف على الأقل." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const r = kind === "in" ? await signIn(email.trim(), password) : await signUp(email.trim(), password);
    setBusy(false);
    if (r === "confirm")
      setMsg({ ok: true, text: "أرسلنا رسالة تأكيد إلى بريدك. افتحها واضغط الرابط، ثم ارجع واضغط «دخول»." });
    else if (r) setMsg({ text: r });
    else onClose();
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <form
        className="modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          go("in");
        }}
      >
        <button type="button" className="modal-x" onClick={onClose} aria-label="إغلاق">
          <X size={16} />
        </button>
        <div className="dark-bar">مزامنة الأجهزة</div>
        <p className="modal-hint">
          سجّل الدخول بنفس الحساب على الكمبيوتر والهاتف لتصبح بياناتك واحدة على الجهازين. تعمل بدون إنترنت أيضاً، وتُرفع
          التعديلات عند عودة الاتصال.
        </p>
        <label>
          البريد الإلكتروني
          <input type="email" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          كلمة المرور
          <input
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {msg && <p className={`modal-msg ${msg.ok ? "ok" : ""}`}>{msg.text}</p>}
        <div className="modal-actions">
          <button type="submit" className="primary" disabled={busy}>
            دخول
          </button>
          <button type="button" disabled={busy} onClick={() => go("up")}>
            إنشاء حساب
          </button>
        </div>
      </form>
    </div>
  );
}

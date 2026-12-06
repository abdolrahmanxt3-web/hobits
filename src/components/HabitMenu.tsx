import { Pause, Play, Trash2 } from "lucide-react";
import type { Habit, Store } from "../store";
import { MONTHS, WEEKDAYS_MID, isDaily } from "../logic";

const ALL = [0, 1, 2, 3, 4, 5, 6];
const monthName = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

/** Popover with a habit's settings: which weekdays, stop/resume, delete. */
export function HabitMenu(p: { store: Store; habit: Habit; monthKey: string; onClose: () => void }) {
  const { store, habit: h, monthKey, onClose } = p;
  const active = isDaily(h) ? ALL : h.days!;

  const toggleDay = (d: number) => {
    const next = active.includes(d) ? active.filter((x) => x !== d) : [...active, d].sort();
    if (!next.length) return; // at least one day
    store.editHabit(h.id, { days: next.length === 7 ? undefined : next });
  };

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="habit-menu" role="dialog" aria-label={`إعدادات ${h.name}`}>
        <div className="hm-title">أيام العادة</div>
        <div className="hm-days">
          {ALL.map((d) => (
            <button key={d} className={active.includes(d) ? "on" : ""} onClick={() => toggleDay(d)}>
              {WEEKDAYS_MID[d]}
            </button>
          ))}
        </div>
        <button className="hm-link" onClick={() => store.editHabit(h.id, { days: undefined })} disabled={isDaily(h)}>
          كل يوم
        </button>
        <p className="hm-hint">الأيام غير المحددة تظهر رمادية ولا تُحسب عليك، والهدف يصير عدد أيامها في الشهر.</p>

        <div className="hm-sep" />
        {h.end ? (
          <>
            <p className="hm-hint">متوقفة: آخر شهر تظهر فيه {monthName(h.end)}.</p>
            <button className="hm-btn" onClick={() => store.editHabit(h.id, { end: undefined })}>
              <Play size={13} /> استئناف العادة
            </button>
          </>
        ) : (
          <button
            className="hm-btn"
            title="تبقى في هذا الشهر وما قبله بسجلها كاملاً، وتختفي من الأشهر القادمة"
            onClick={() => {
              store.editHabit(h.id, { end: monthKey });
              onClose();
            }}
          >
            <Pause size={13} /> إيقاف بعد {monthName(monthKey)}
          </button>
        )}
        <button
          className="hm-btn danger"
          onClick={() => {
            if (confirm(`حذف «${h.name}» نهائياً من كل الأشهر مع كل سجلها؟ لا يمكن التراجع.`)) {
              store.removeHabit(h.id);
              onClose();
            }
          }}
        >
          <Trash2 size={13} /> حذف نهائي
        </button>
      </div>
    </>
  );
}

import { useRef, useState } from "react";
import { Check, Download, Flame, MoreHorizontal, Upload } from "lucide-react";
import { parseBackup, type Store } from "../store";
import {
  MONTHS,
  WEEKDAYS,
  dailyPct,
  delta,
  habitRate,
  habitStats,
  monthRate,
  prevMonth,
  isDaily,
  isDone,
  iso,
  scheduledOn,
  totals,
  weekPct,
  weeksOf,
  type MonthInfo,
} from "../logic";
import { HabitMenu } from "./HabitMenu";
import { SyncPanel } from "./SyncPanel";
import { ROSE_STAGE_NAMES, Rose, RoseDefs } from "./Rose";

/** Number of analysis columns: goal, actual, left, progress, %, streak, best. */
const A = 7;

interface Props {
  store: Store;
  mi: MonthInfo;
  setYm: (y: number, m: number) => void;
}

const MOOD_OPTS = [1, 2, 3, 4, 5];
const SLEEP_OPTS = Array.from({ length: 13 }, (_, i) => i);

export function Tracker({ store, mi, setYm }: Props) {
  const { data } = store;
  const [newName, setNewName] = useState("");
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const weeks = weeksOf(mi);
  const stats = habitStats(data, mi);
  const tot = totals(stats);
  const prev = prevMonth(mi);
  const top10 = [...stats].sort((a, b) => b.pct - a.pct || b.actual - a.actual).slice(0, 10);
  const nowYear = new Date().getFullYear();
  const years = [nowYear - 2, nowYear - 1, nowYear, nowYear + 1, nowYear + 2];

  const isToday = (d: Date) => iso(d) === mi.todayIso;
  const isFuture = (d: Date) => iso(d) > mi.todayIso;
  const dayCls = (d: Date, i: number) =>
    `${isToday(d) ? "today" : ""} ${i % 7 === 0 ? "wk-start" : ""}`;

  const addHabit = () => {
    const n = newName.trim();
    if (!n) return;
    store.addHabit(n, mi.total, mi.key);
    setNewName("");
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `عاداتي-نسخة-${mi.todayIso}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed) return alert("هذا الملف ليس نسخة احتياطية صالحة من عاداتي.");
    if (confirm(`استبدال كل بياناتك الحالية بالنسخة «${file.name}» (${parsed.habits.length} عادات)؟`))
      store.replaceAll(parsed);
  };

  return (
    <div className="sheet-wrap">
      <RoseDefs />
      <table className="sheet">
        <tbody>
          {/* ---------- top band: settings | daily chart | weekly chart + totals + donut ---------- */}
          <tr className="r-top">
            <td className="settings">
              <div className="dark-bar big">متتبع العادات</div>
              <div className="kv">
                <span className="dark-bar">السنة</span>
                <select value={mi.year} onChange={(e) => setYm(Number(e.target.value), mi.month)}>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div className="kv">
                <span className="dark-bar">الشهر</span>
                <select value={mi.month} onChange={(e) => setYm(mi.year, Number(e.target.value))}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="io">
                <button onClick={exportBackup} title="حفظ ملف نسخة احتياطية من كل بياناتك">
                  <Download size={13} /> تصدير
                </button>
                <button onClick={() => fileRef.current?.click()} title="استرجاع بياناتك من ملف نسخة احتياطية">
                  <Upload size={13} /> استيراد
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    importBackup(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
              <SyncPanel store={store} />
            </td>

            <td colSpan={mi.total} className="panel">
              <div className="dark-bar">التقدّم اليومي</div>
              <div className="chart daily">
                <Gridlines />
                <div className="bars" style={{ gridTemplateColumns: `repeat(${mi.total}, 1fr)` }}>
                  {mi.days.map((d) => {
                    const p = isFuture(d) ? 0 : dailyPct(data, d);
                    return (
                      <div key={d.getDate()} className="bar-slot" title={`${d.getDate()}: ${p}%`}>
                        <div className={`bar ${isToday(d) ? "is-today" : ""}`} style={{ height: `${p}%` }} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </td>

            <td colSpan={A} className="panel">
              <div className="summary">
                <div className="weekly">
                  <div className="dark-bar">التقدّم الأسبوعي</div>
                  <div className="chart">
                    <Gridlines />
                    <div className="bars wide" style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}>
                      {weeks.map((w, i) => (
                        <div key={i} className="bar-slot">
                          <div className="bar" style={{ height: `${weekPct(data, w)}%` }} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="axis" style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}>
                    {weeks.map((_, i) => (
                      <span key={i}>أ{i + 1}</span>
                    ))}
                  </div>
                </div>
                <div className="totals">
                  <Box label="الهدف" value={tot.goal} />
                  <Box label="المنجز" value={tot.done} />
                  <Box label="المتبقي" value={tot.left} />
                </div>
                <div className="overall">
                  <div className="dark-bar">الإحصائيات العامة</div>
                  <Donut pct={tot.pct} />
                  <div className="vs-prev">
                    <Delta value={delta(monthRate(data, mi), monthRate(data, prev))} long />
                  </div>
                </div>
              </div>
            </td>
          </tr>

          {/* ---------- grid header ---------- */}
          <tr className="r-weeks">
            <th rowSpan={3} className="habits-head">
              عاداتي
            </th>
            {weeks.map((w, i) => (
              <th key={i} colSpan={w.length} className="week-head wk-start">
                الأسبوع {i + 1}
              </th>
            ))}
            <th colSpan={A} rowSpan={2} className="analysis-head">
              التحليل
            </th>
          </tr>
          <tr className="r-wd">
            {mi.days.map((d, i) => (
              <th key={i} className={dayCls(d, i)}>
                {WEEKDAYS[d.getDay()]}
              </th>
            ))}
          </tr>
          <tr className="r-num">
            {mi.days.map((d, i) => (
              <th key={i} className={dayCls(d, i)}>
                {d.getDate()}
              </th>
            ))}
            <th className="a-col a-first">الهدف</th>
            <th className="a-col">الفعلي</th>
            <th className="a-col">المتبقي</th>
            <th className="a-prog">التقدّم</th>
            <th className="a-col">%</th>
            <th className="a-col" title="عدد الأيام المتتالية الحالية">السلسلة</th>
            <th className="a-col" title="أطول سلسلة على الإطلاق">الأفضل</th>
          </tr>

          {/* ---------- habits ---------- */}
          {stats.map(({ habit: h, goal, actual, left, pct, current, best }) => (
            <tr key={h.id} className={`r-habit ${h.end === mi.key ? "stopping" : ""}`}>
              <td className="name">
                <input value={h.name} onChange={(e) => store.editHabit(h.id, { name: e.target.value })} />
                <button
                  className="more"
                  title="إعدادات العادة"
                  aria-label={`إعدادات ${h.name}`}
                  onClick={() => setMenuFor(menuFor === h.id ? null : h.id)}
                >
                  <MoreHorizontal size={14} />
                </button>
                {menuFor === h.id && (
                  <HabitMenu store={store} habit={h} monthKey={mi.key} onClose={() => setMenuFor(null)} />
                )}
              </td>
              {mi.days.map((d, i) => {
                const key = iso(d);
                const on = isDone(data, key, h.id);
                const due = scheduledOn(h, d);
                return (
                  <td key={key} className={`cell ${dayCls(d, i)} ${due ? "" : "off"}`}>
                    {due ? (
                      <button
                        className={`box ${on ? "on" : ""}`}
                        disabled={isFuture(d)}
                        aria-pressed={on}
                        aria-label={`${h.name} ${d.getDate()}`}
                        onClick={() => store.toggle(key, h.id)}
                      >
                        {on && <Check size={11} strokeWidth={3.5} />}
                      </button>
                    ) : (
                      <span className="rest" title="ليس من أيام هذه العادة" />
                    )}
                  </td>
                );
              })}
              <td className="a-col a-first">
                {isDaily(h) ? (
                  <>
                    <input
                      className="goal"
                      inputMode="numeric"
                      value={h.goal}
                      title="الهدف: عدد الأيام في الشهر"
                      onChange={(e) => {
                        const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                        store.editHabit(h.id, { goal: Math.max(1, Math.min(31, n || 1)) });
                      }}
                    />
                    {h.goal > goal && <span className="cap" title="الشهر أقصر من الهدف">*</span>}
                  </>
                ) : (
                  <span title="عدد أيام هذه العادة في الشهر">{goal}</span>
                )}
              </td>
              <td className="a-col">{actual}</td>
              <td className="a-col">{left}</td>
              <td className="a-prog">
                <div className="pbar">
                  <div className={pct >= 100 ? "full" : ""} style={{ width: `${pct}%` }} />
                </div>
              </td>
              <td className="a-col pct">
                {pct}%
                <Delta value={delta(habitRate(data, h, mi), habitRate(data, h, prev))} />
              </td>
              <td className={`a-col streak ${current > 0 ? "hot" : ""}`}>
                {current > 0 && <Flame size={12} />}
                {current}
              </td>
              <td className="a-col">{best}</td>
            </tr>
          ))}
          <tr className="r-habit r-add">
            <td className="name">
              <input
                placeholder="+ عادة جديدة"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addHabit()}
                onBlur={addHabit}
              />
            </td>
            {mi.days.map((d, i) => (
              <td key={i} className={`cell ${dayCls(d, i)}`}>
                <span className="box ghost" />
              </td>
            ))}
            <td colSpan={A} />
          </tr>

          {/* ---------- garden: one rose per day, growing with that day's completion ---------- */}
          <tr className="r-garden">
            <td className="name garden-label">
              <span>حديقتي</span>
              <small>وردة لكل يوم</small>
            </td>
            {mi.days.map((d, i) => (
              <td key={i} className={dayCls(d, i)}>
                <Rose pct={isFuture(d) ? 0 : dailyPct(data, d)} future={isFuture(d)} today={isToday(d)} />
              </td>
            ))}
            <td colSpan={A} className="garden-legend">
              <div className="gl-title">كل وردة تكبر مع إنجاز يومها</div>
              <div className="gl-steps">
                {([0, 10, 30, 60, 80, 100] as const).map((p, i) => (
                  <div key={p} className="gl-step">
                    <Rose pct={p} />
                    <span>{ROSE_STAGE_NAMES[i]}</span>
                    <small>{["0%", "+1%", "25%", "50%", "75%", "100%"][i]}</small>
                  </div>
                ))}
              </div>
            </td>
          </tr>

          {/* ---------- wellness + top 10 ---------- */}
          <tr className="r-well-head">
            <th className="habits-head small">الحالة العامة</th>
            <th colSpan={mi.total} className="week-head">
              الحالة العامة
            </th>
            <td colSpan={A} rowSpan={4} className="top10">
              <div className="dark-bar">أفضل 10 عادات</div>
              <ol>
                {top10.map((s) => (
                  <li key={s.habit.id}>
                    <span className="t-name">{s.habit.name || "—"}</span>
                    <span className="t-pct">{s.pct}%</span>
                  </li>
                ))}
              </ol>
            </td>
          </tr>
          <tr className="r-well">
            <td className="name label">المزاج (1–5)</td>
            {mi.days.map((d, i) => (
              <td key={i} className={dayCls(d, i)}>
                <DaySelect
                  value={data.wellness[iso(d)]?.mood}
                  options={MOOD_OPTS}
                  disabled={isFuture(d)}
                  onChange={(v) => store.setWellness(iso(d), { mood: v })}
                />
              </td>
            ))}
          </tr>
          <tr className="r-well">
            <td className="name label">ساعات النوم</td>
            {mi.days.map((d, i) => (
              <td key={i} className={dayCls(d, i)}>
                <DaySelect
                  value={data.wellness[iso(d)]?.sleep}
                  options={SLEEP_OPTS}
                  disabled={isFuture(d)}
                  onChange={(v) => store.setWellness(iso(d), { sleep: v })}
                />
              </td>
            ))}
          </tr>
          <tr className="r-line">
            <td className="name legend">
              <span>
                <i className="dot mood" /> المزاج
              </span>
              <span>
                <i className="dash sleep" /> ساعات النوم
              </span>
            </td>
            <td colSpan={mi.total}>
              <WellnessChart store={store} mi={mi} />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/**
 * Change vs last month, in percentage points, comparing the share of scheduled days done
 * up to today (so a half-finished month is compared fairly with a full one).
 */
function Delta({ value, long }: { value: number | null; long?: boolean }) {
  if (value === null) return long ? <span className="delta none">لا توجد بيانات للشهر الماضي</span> : null;
  const tip = "مقارنة بالشهر الماضي (نسبة الأيام المنجزة حتى اليوم)";
  if (Math.abs(value) < 1)
    return (
      <span className="delta same" title={tip}>
        {long ? "= مثل الشهر الماضي" : "="}
      </span>
    );
  const up = value > 0;
  return (
    <span className={`delta ${up ? "up" : "down"}`} title={tip}>
      {up ? "▲" : "▼"}
      {Math.abs(value)}
      {long && " عن الشهر الماضي"}
    </span>
  );
}

function Gridlines() {
  return (
    <div className="gridlines" aria-hidden>
      {[100, 75, 50, 25, 0].map((v) => (
        <div key={v}>
          <span>{v}%</span>
        </div>
      ))}
    </div>
  );
}

function Box({ label, value }: { label: string; value: number }) {
  return (
    <div className="tbox">
      <div className="dark-bar">{label}</div>
      <div className="tval">{value}</div>
    </div>
  );
}

function Donut({ pct }: { pct: number }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className="donut">
      <defs>
        <linearGradient id="donut-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3a3a" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill="none" className="donut-ring" strokeWidth="0.6" />
      <circle cx="50" cy="50" r={r} fill="none" className="donut-track" strokeWidth="13" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        className="donut-arc"
        strokeWidth="13"
        strokeLinecap={pct > 0 && pct < 100 ? "round" : "butt"}
        style={{ strokeDasharray: `${(pct / 100) * c} ${c}` }}
        transform="rotate(-90 50 50)"
      />
      <circle cx="50" cy="50" r="26" fill="#fdfcf8" />
      <text x="50" y="47" textAnchor="middle" dominantBaseline="central" className="donut-txt">
        {pct}%
      </text>
      <text x="50" y="61" textAnchor="middle" className="donut-sub">
        من الهدف
      </text>
    </svg>
  );
}

function DaySelect(p: {
  value?: number;
  options: number[];
  disabled: boolean;
  onChange: (v: number | undefined) => void;
}) {
  return (
    <select
      className="day-select"
      value={p.value ?? ""}
      disabled={p.disabled}
      onChange={(e) => p.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
    >
      <option value="">·</option>
      {p.options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

/** Mood (1–5) and sleep (0–12h) as two lines on one 0..100 scale. Days are laid out right-to-left to match the grid. */
function WellnessChart({ store, mi }: { store: Store; mi: MonthInfo }) {
  const W = mi.total * 10;
  const x = (i: number) => W - (i * 10 + 5);
  const path = (get: (i: number) => number | undefined) => {
    let d = "";
    let pen = false;
    mi.days.forEach((day, i) => {
      const v = get(i);
      if (v === undefined) return void (pen = false);
      d += `${pen ? "L" : "M"}${x(i)},${v} `;
      pen = true;
    });
    return d;
  };
  const w = (i: number) => store.data.wellness[iso(mi.days[i])];
  const mood = path((i) => (w(i)?.mood === undefined ? undefined : 95 - ((w(i)!.mood! - 1) / 4) * 85));
  const sleep = path((i) => (w(i)?.sleep === undefined ? undefined : 95 - (w(i)!.sleep! / 12) * 85));
  return (
    <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" className="well-chart">
      {[10, 52.5, 95].map((y) => (
        <line key={y} x1="0" x2={W} y1={y} y2={y} stroke="#e4e4e4" vectorEffect="non-scaling-stroke" />
      ))}
      <path d={sleep} fill="none" stroke="#c5a46d" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      <path d={mood} fill="none" stroke="#111" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

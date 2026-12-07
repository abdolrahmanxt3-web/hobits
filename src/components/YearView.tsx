import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Store } from "../store";
import {
  MONTHS,
  WEEKDAYS,
  WEEKDAYS_MID,
  dayCounts,
  iso,
  monthInfo,
  monthRate,
  tracked,
  weekdayRates,
} from "../logic";

interface Props {
  store: Store;
  year: number;
  setYear: (y: number) => void;
  openMonth: (m: number) => void;
}

/** Shade for a day's completion: light grey (little) → black (most) → gold (perfect day). */
function shade(pct: number) {
  if (pct >= 100) return "linear-gradient(145deg, #efdcb4, #b8935a)";
  if (pct >= 75) return "#3d3d3d";
  if (pct >= 50) return "#707070";
  if (pct >= 25) return "#a3a3a3";
  if (pct > 0) return "#cccccc";
  return "#ececec";
}

/** The whole year at a glance: one small calendar per month, each day shaded by how much got done. */
export function YearView({ store, year, setYear, openMonth }: Props) {
  const { data } = store;
  const today = new Date();
  const todayIso = iso(today);
  const months = Array.from({ length: 12 }, (_, m) => monthInfo(year, m, today));
  const rates = months.map((mi) => monthRate(data, mi));

  // Year totals, up to today.
  let done = 0;
  let due = 0;
  let perfect = 0;
  for (const mi of months)
    for (const d of mi.days) {
      if (!tracked(data, iso(d), todayIso)) continue;
      const [a, b] = dayCounts(data, d);
      done += a;
      due += b;
      if (b && a === b) perfect++;
    }
  const yearPct = due ? Math.round((done / due) * 100) : null;

  let best = -1;
  rates.forEach((r, i) => r !== null && (best === -1 || r > rates[best]!) && (best = i));

  const wd = weekdayRates(data, year, todayIso);
  let bestWd = -1;
  let worstWd = -1;
  wd.forEach((r, i) => {
    if (r === null) return;
    if (bestWd === -1 || r > wd[bestWd]!) bestWd = i;
    if (worstWd === -1 || r < wd[worstWd]!) worstWd = i;
  });

  return (
    <div className="sheet-wrap year">
      <div className="year-head">
        <div className="dark-bar big">سنة {year}</div>
        <div className="year-nav">
          <button onClick={() => setYear(year - 1)} aria-label="السنة السابقة">
            <ChevronRight size={16} />
          </button>
          <button onClick={() => setYear(year + 1)} aria-label="السنة التالية">
            <ChevronLeft size={16} />
          </button>
        </div>
        <div className="year-stats">
          <Stat label="إنجاز السنة" value={yearPct === null ? "—" : `${yearPct}%`} />
          <Stat label="أفضل شهر" value={best === -1 ? "—" : `${MONTHS[best]} · ${rates[best]}%`} />
          <Stat label="أيام كاملة 100%" value={String(perfect)} />
          <Stat
            label="أقوى يوم / أضعف يوم"
            value={bestWd === -1 ? "—" : `${WEEKDAYS_MID[bestWd]} ${wd[bestWd]}% / ${WEEKDAYS_MID[worstWd]} ${wd[worstWd]}%`}
          />
        </div>
      </div>

      <div className="year-grid">
        {months.map((mi, m) => {
          const lead = mi.days[0].getDay(); // empty cells before day 1 (week starts Sunday)
          return (
            <button key={m} className="mini" onClick={() => openMonth(m)} title={`فتح ${MONTHS[m]}`}>
              <div className="mini-head">
                <span>{MONTHS[m]}</span>
                <span>{rates[m] === null ? "" : `${rates[m]}%`}</span>
              </div>
              <div className="mini-cal">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="wd">
                    {w}
                  </span>
                ))}
                {Array.from({ length: lead }, (_, i) => (
                  <span key={`e${i}`} />
                ))}
                {mi.days.map((d) => {
                  const k = iso(d);
                  const [a, b] = dayCounts(data, d);
                  const future = !tracked(data, k, todayIso); // future, or before tracking started
                  const pct = b ? Math.round((a / b) * 100) : 0;
                  return (
                    <span
                      key={k}
                      className={`day ${future || !b ? "empty" : ""} ${k === todayIso ? "is-today" : ""}`}
                      style={future || !b ? undefined : { background: shade(pct) }}
                      title={future || !b ? `${d.getDate()}` : `${d.getDate()} ${MONTHS[m]}: ${pct}%`}
                    />
                  );
                })}
              </div>
            </button>
          );
        })}
      </div>

      <div className="legend-row">
        <span>أقل</span>
        {[0, 10, 30, 60, 80, 100].map((p) => (
          <i key={p} style={{ background: shade(p) }} />
        ))}
        <span>أكثر</span>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="ystat">
      <div className="dark-bar">{label}</div>
      <div className="yval">{value}</div>
    </div>
  );
}

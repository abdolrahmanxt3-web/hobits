import { useEffect, useState } from "react";
import { useAppData } from "./store";
import { MONTHS, monthInfo } from "./logic";
import { Tracker } from "./components/Tracker";
import { YearView } from "./components/YearView";
import { FitToScreen } from "./components/FitToScreen";

export default function App() {
  const store = useAppData();
  const [today, setToday] = useState(() => new Date());
  const [ym, setYmState] = useState(() => ({ y: today.getFullYear(), m: today.getMonth() }));
  const [view, setView] = useState<"month" | "year">("month");
  const setYm = (y: number, m: number) => {
    setYmState({ y, m });
    setView("month");
  };

  // Keep "today" correct if the app stays open past midnight.
  useEffect(() => {
    const t = setInterval(() => setToday(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const mi = monthInfo(ym.y, ym.m, today);

  return (
    <div className="app">
      <main>
        <FitToScreen>
          {view === "month" ? (
            <Tracker store={store} mi={mi} setYm={setYm} />
          ) : (
            <YearView
              store={store}
              year={ym.y}
              setYear={(y) => setYmState((s) => ({ ...s, y }))}
              openMonth={(m) => setYm(ym.y, m)}
            />
          )}
        </FitToScreen>
      </main>
      <nav className="month-tabs">
        <button className={`year-tab ${view === "year" ? "on" : ""}`} onClick={() => setView("year")}>
          السنة {ym.y}
        </button>
        {MONTHS.map((name, i) => (
          <button key={name} className={view === "month" && i === ym.m ? "on" : ""} onClick={() => setYm(ym.y, i)}>
            {name}
          </button>
        ))}
      </nav>
    </div>
  );
}

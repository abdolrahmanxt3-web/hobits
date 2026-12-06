import { useEffect, useState } from "react";
import { useAppData } from "./store";
import { MONTHS, monthInfo } from "./logic";
import { Tracker } from "./components/Tracker";

export default function App() {
  const store = useAppData();
  const [today, setToday] = useState(() => new Date());
  const [ym, setYmState] = useState(() => ({ y: today.getFullYear(), m: today.getMonth() }));
  const setYm = (y: number, m: number) => setYmState({ y, m });

  // Keep "today" correct if the app stays open past midnight.
  useEffect(() => {
    const t = setInterval(() => setToday(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const mi = monthInfo(ym.y, ym.m, today);

  return (
    <div className="app">
      <main>
        <Tracker store={store} mi={mi} setYm={setYm} />
      </main>
      <nav className="month-tabs">
        {MONTHS.map((name, i) => (
          <button key={name} className={i === ym.m ? "on" : ""} onClick={() => setYm(ym.y, i)}>
            {name}
          </button>
        ))}
      </nav>
    </div>
  );
}

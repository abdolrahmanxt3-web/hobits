import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Scales its content uniformly (CSS zoom) so the sheet fills the window's width on any screen,
 * from a laptop to a large monitor. Zoom re-lays out the text, so it stays sharp (unlike transform).
 */
export function FitToScreen({ children, padding = 28 }: { children: ReactNode; padding?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.zoom = "1";
      const natural = el.getBoundingClientRect().width;
      if (!natural) return;
      const available = document.documentElement.clientWidth - padding;
      el.style.zoom = String(Math.min(2.2, Math.max(0.55, available / natural)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });

  return (
    <div ref={ref} className="fit">
      {children}
    </div>
  );
}

/**
 * The rose under each day. It grows with that day's completion:
 * seed → sprout → young plant → growing → bud (75%) → full bloom (100%).
 * Drawn in the app's palette: near-black petals and leaves, champagne-gold edges and heart.
 */

export type RoseStage = 0 | 1 | 2 | 3 | 4 | 5;

export function roseStage(pct: number): RoseStage {
  if (pct >= 100) return 5;
  if (pct >= 75) return 4;
  if (pct >= 50) return 3;
  if (pct >= 25) return 2;
  if (pct > 0) return 1;
  return 0;
}

export const ROSE_STAGE_NAMES = ["بذرة", "برعم", "نبتة", "تنمو", "زِرّ", "وردة"];

/** Shared gradients, rendered once per page (every rose refers to them by id). */
export function RoseDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <linearGradient id="rz-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a7a7a" />
          <stop offset="1" stopColor="#262626" />
        </linearGradient>
        <linearGradient id="rz-stem" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4a4a" />
          <stop offset="1" stopColor="#1c1c1c" />
        </linearGradient>
        <radialGradient id="rz-petal-out" cx="0.5" cy="0.85" r="0.9">
          <stop offset="0" stopColor="#0b0b0b" />
          <stop offset="0.7" stopColor="#262626" />
          <stop offset="1" stopColor="#3d3d3d" />
        </radialGradient>
        <radialGradient id="rz-petal-in" cx="0.5" cy="0.8" r="0.9">
          <stop offset="0" stopColor="#050505" />
          <stop offset="1" stopColor="#2e2e2e" />
        </radialGradient>
        <radialGradient id="rz-heart" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#f3e2bd" />
          <stop offset="0.6" stopColor="#c9a66b" />
          <stop offset="1" stopColor="#8a6a36" />
        </radialGradient>
        <radialGradient id="rz-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#d9bd84" stopOpacity="0.55" />
          <stop offset="1" stopColor="#d9bd84" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

const GOLD = "#c9a66b";

function Leaf({ y, side, s = 1 }: { y: number; side: 1 | -1; s?: number }) {
  // Pointed leaf growing out of the stem at height y.
  return (
    <path
      d={`M16 ${y} c ${side * 3 * s} ${-4 * s}, ${side * 8 * s} ${-4 * s}, ${side * 10 * s} ${-1 * s} c ${-side * 3 * s} ${3.5 * s}, ${-side * 7 * s} ${3.5 * s}, ${-side * 10 * s} ${1 * s} Z`}
      fill="url(#rz-leaf)"
      stroke={GOLD}
      strokeOpacity="0.35"
      strokeWidth="0.4"
    />
  );
}

export function Rose({ pct, future, today }: { pct: number; future?: boolean; today?: boolean }) {
  const stage = future ? 0 : roseStage(pct);
  const top = [66, 56, 46, 36, 24, 22][stage];
  return (
    <svg
      viewBox="0 0 32 72"
      className={`rose stage-${stage} ${future ? "future" : ""} ${today ? "today" : ""}`}
      role="img"
      aria-label={future ? "يوم قادم" : `${ROSE_STAGE_NAMES[stage]} · ${pct}%`}
    >
      <title>{future ? "" : `${ROSE_STAGE_NAMES[stage]} · ${pct}%`}</title>
      {/* soil */}
      <ellipse cx="16" cy="69" rx="9" ry="1.6" fill="#1a1a1a" opacity={future ? 0.12 : 0.22} />

      {/* key=stage remounts the plant so it plays the grow animation whenever it reaches a new stage */}
      <g key={stage} className="rose-plant">
        {stage === 0 ? (
          <>
            <ellipse cx="16" cy="67" rx="3.2" ry="2.2" fill="#2a2a2a" />
            <circle cx="16.8" cy="66.2" r="0.8" fill={GOLD} opacity={future ? 0.4 : 0.9} />
          </>
        ) : (
          <>
            <path
              d={`M16 68 C 15 ${(68 + top) / 2 + 4}, 17 ${(68 + top) / 2 - 4}, 16 ${top}`}
              stroke="url(#rz-stem)"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
            {stage === 1 && (
              <>
                <Leaf y={58} side={1} s={0.55} />
                <Leaf y={58} side={-1} s={0.55} />
              </>
            )}
            {stage >= 2 && <Leaf y={58} side={-1} s={0.85} />}
            {stage >= 2 && <Leaf y={52} side={1} s={0.8} />}
            {stage >= 3 && <Leaf y={44} side={-1} s={0.8} />}
            {stage >= 4 && <Leaf y={34} side={1} s={0.7} />}

            {stage === 4 && (
              <g className="bud">
                <path d="M16 24 C 11 20, 12 12, 16 9 C 20 12, 21 20, 16 24 Z" fill="url(#rz-petal-out)" stroke={GOLD} strokeWidth="0.6" />
                <path d="M16 9 C 15 12, 15 16, 16 19" stroke={GOLD} strokeWidth="0.6" fill="none" opacity="0.8" />
                <path d="M12.5 21 C 14 24, 18 24, 19.5 21 L 16 26 Z" fill="url(#rz-leaf)" />
              </g>
            )}

            {stage === 5 && (
              <g className="bloom">
                <circle cx="16" cy="14" r="14" fill="url(#rz-glow)" className="glow" />
                {[0, 72, 144, 216, 288].map((a) => (
                  <ellipse
                    key={a}
                    cx="16"
                    cy="7.6"
                    rx="5.4"
                    ry="6.6"
                    transform={`rotate(${a} 16 14)`}
                    fill="url(#rz-petal-out)"
                    stroke={GOLD}
                    strokeWidth="0.55"
                    strokeOpacity="0.9"
                  />
                ))}
                {[36, 108, 180, 252, 324].map((a) => (
                  <ellipse
                    key={a}
                    cx="16"
                    cy="10"
                    rx="3.6"
                    ry="4.4"
                    transform={`rotate(${a} 16 14)`}
                    fill="url(#rz-petal-in)"
                    stroke={GOLD}
                    strokeWidth="0.45"
                    strokeOpacity="0.7"
                  />
                ))}
                <circle cx="16" cy="14" r="2.9" fill="url(#rz-heart)" />
                <path d="M14.6 13.4 a1.6 1.6 0 1 1 2.4 1.6" stroke="#6b4f22" strokeWidth="0.45" fill="none" />
              </g>
            )}
          </>
        )}
      </g>
    </svg>
  );
}

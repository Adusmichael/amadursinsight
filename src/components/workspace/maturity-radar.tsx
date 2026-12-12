"use client";

import { MATURITY_KEYS, MATURITY_LABEL, categoryTone, type MaturityKey } from "@/lib/health";
import { cn } from "@/lib/utils";
import { toneBar, toneText } from "./tone";

/** Radar chart plus an accessible bar list of the same numbers. */
export function MaturityRadar({ maturity }: { maturity: Record<MaturityKey, number> }) {
  const n = MATURITY_KEYS.length;
  const cx = 210;
  const cy = 150;
  const R = 95;
  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const point = (i: number, value: number) => {
    const r = (R * value) / 100;
    return [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))] as const;
  };
  const ring = (value: number) =>
    MATURITY_KEYS.map((_, i) => point(i, value).join(",")).join(" ");
  const shape = MATURITY_KEYS.map((k, i) => point(i, maturity[k]).join(",")).join(" ");

  return (
    <div className="grid items-center gap-4 md:grid-cols-[minmax(0,24rem)_1fr]">
      <svg
        viewBox="0 0 420 300"
        className="mx-auto w-full max-w-[24rem]"
        role="img"
        aria-label="Requirements maturity radar chart"
      >
        {[25, 50, 75, 100].map((v) => (
          <polygon key={v} points={ring(v)} fill="none" stroke="var(--rule)" strokeWidth="1" />
        ))}
        {MATURITY_KEYS.map((_, i) => {
          const [x, y] = point(i, 100);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--rule)" strokeWidth="1" />;
        })}
        <polygon points={shape} fill="var(--accent)" fillOpacity="0.18" stroke="var(--accent)" strokeWidth="2" />
        {MATURITY_KEYS.map((k, i) => {
          const [x, y] = point(i, maturity[k]);
          return <circle key={k} cx={x} cy={y} r="3" fill="var(--accent)" />;
        })}
        {MATURITY_KEYS.map((k, i) => {
          const [x, y] = point(i, 122);
          const cos = Math.cos(angle(i));
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          return (
            <text
              key={k}
              x={x}
              y={y + 3}
              textAnchor={anchor}
              fontSize="11"
              className="fill-ink-soft font-mono"
            >
              {MATURITY_LABEL[k]}
            </text>
          );
        })}
      </svg>

      <ul className="space-y-1.5">
        {MATURITY_KEYS.map((k) => {
          const v = maturity[k];
          const tone = categoryTone(v);
          return (
            <li key={k} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-2">
              <span className="truncate text-[0.8rem] text-ink">{MATURITY_LABEL[k]}</span>
              <div className="h-1.5 rounded-full bg-rule">
                <div className={cn("h-1.5 rounded-full", toneBar[tone])} style={{ width: `${v}%` }} />
              </div>
              <span className={cn("text-right font-mono text-[0.74rem]", toneText[tone])}>{v}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

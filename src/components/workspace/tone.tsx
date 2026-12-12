import type { Severity, Tone } from "@/lib/health";
import { cn } from "@/lib/utils";

export const toneText: Record<Tone, string> = {
  good: "text-good",
  warn: "text-flag",
  bad: "text-bad",
};

export const tonePill: Record<Tone, string> = {
  good: "border-good/40 bg-good-wash text-good",
  warn: "border-flag/40 bg-flag-wash text-flag",
  bad: "border-bad/40 bg-bad-wash text-bad",
};

export const toneBar: Record<Tone, string> = {
  good: "bg-good",
  warn: "bg-flag",
  bad: "bg-bad",
};

export const toneVar: Record<Tone, string> = {
  good: "var(--good)",
  warn: "var(--flag)",
  bad: "var(--bad)",
};

export const severityTone: Record<Severity, Tone> = {
  critical: "bad",
  high: "bad",
  medium: "warn",
  low: "good",
};

export const severityDot: Record<Severity, string> = {
  critical: "bg-bad",
  high: "bg-flag",
  medium: "bg-caution",
  low: "bg-good",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-1.5 py-0.5 font-mono text-[0.6rem] uppercase tracking-[0.09em]",
        tonePill[tone],
      )}
    >
      {children}
    </span>
  );
}

export function SubHeading({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
      <h3 className="font-display text-[0.95rem] font-semibold tracking-tight text-ink">{children}</h3>
      {note && <span className="font-mono text-[0.64rem] text-ink-faint">{note}</span>}
    </div>
  );
}

export function ScoreDial({ score, tone, size = "h-28 w-28" }: { score: number; tone: Tone; size?: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className={cn("shrink-0", size)} role="img" aria-label={`Score ${score} out of 100`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--rule)" strokeWidth="8" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke={toneVar[tone]}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${(score / 100) * c} ${c}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="49" textAnchor="middle" className="fill-ink font-display" fontSize="26" fontWeight="700">
        {score}
      </text>
      <text x="50" y="66" textAnchor="middle" className="fill-ink-faint font-mono" fontSize="9">
        / 100
      </text>
    </svg>
  );
}

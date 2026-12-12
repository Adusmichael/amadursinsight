"use client";

import { executiveRatings, packageBand, type HealthReview, type Level, type Tone } from "@/lib/health";
import { cn } from "@/lib/utils";
import { MaturityRadar } from "./maturity-radar";
import { READINESS_TITLE, SeveritySummary } from "./readiness-panel";
import { Pill, ScoreDial, SubHeading, toneText } from "./tone";

const riskTone: Record<Level, Tone> = { High: "bad", Medium: "warn", Low: "good" };
const maturityTone: Record<Level, Tone> = { High: "good", Medium: "warn", Low: "bad" };

function Stat({ label, value, tone }: { label: string; value: string; tone?: Tone }) {
  return (
    <div className="rounded-md border border-rule bg-paper px-3 py-2.5">
      <div className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-faint">{label}</div>
      <div className={cn("mt-0.5 font-display text-xl font-bold tracking-tight", tone ? toneText[tone] : "text-ink")}>
        {value}
      </div>
    </div>
  );
}

/** PM / sponsor summary - readable in about 20 seconds. */
export function ExecutiveView({
  review,
  projectName,
  requirementCount,
  stale,
}: {
  review: HealthReview;
  projectName: string;
  requirementCount: number;
  stale: boolean;
}) {
  const band = packageBand(review.healthScore);
  const r = executiveRatings(review);

  return (
    <section className="space-y-6 rounded-lg border border-rule bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="font-mono text-[0.66rem] uppercase tracking-[0.1em] text-ink-faint">
            Executive summary
          </span>
          <h2 className="font-display text-xl font-bold tracking-tight text-ink">{projectName}</h2>
          <p className="mt-0.5 text-[0.82rem] text-ink-soft">
            {requirementCount} requirements reviewed · {new Date(review.reviewedAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ScoreDial score={review.healthScore} tone={band.tone} size="h-20 w-20" />
          <div>
            <div className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-faint">{READINESS_TITLE}</div>
            <div className={cn("font-display text-lg font-bold", toneText[band.tone])}>{band.label}</div>
            <Pill tone={band.tone}>{band.verdict}</Pill>
          </div>
        </div>
      </div>

      {stale && (
        <p className="rounded-md border border-flag/40 bg-flag-wash px-3 py-2 text-[0.82rem] text-flag">
          Requirements have changed since this review &mdash; figures may be out of date.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Project risk" value={r.projectRisk} tone={riskTone[r.projectRisk]} />
        <Stat label="Requirements maturity" value={r.maturity} tone={maturityTone[r.maturity]} />
        <Stat label="Build readiness" value={`${r.buildReadiness}%`} tone={band.tone} />
        <Stat
          label="Critical decisions required"
          value={String(r.criticalDecisions)}
          tone={r.criticalDecisions > 0 ? "warn" : "good"}
        />
      </div>

      <SeveritySummary review={review} />

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <SubHeading>Top risks</SubHeading>
          {review.executive.topRisks.length ? (
            <ol className="list-decimal space-y-1 pl-5 text-[0.88rem] leading-relaxed text-ink">
              {review.executive.topRisks.slice(0, 3).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
          ) : (
            <p className="text-[0.82rem] text-ink-faint">None raised.</p>
          )}
        </div>
        <div>
          <SubHeading>Decisions required before build</SubHeading>
          {review.executive.decisionsRequired.length ? (
            <ol className="list-decimal space-y-1 pl-5 text-[0.88rem] leading-relaxed text-ink">
              {review.executive.decisionsRequired.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
          ) : (
            <p className="text-[0.82rem] text-ink-faint">No outstanding decisions.</p>
          )}
        </div>
      </div>

      {review.executive.recommendedAction && (
        <div className="rounded-md border border-accent/30 bg-accent-wash px-4 py-3">
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-accent-ink">
            Recommended action
          </span>
          <p className="mt-0.5 text-[1rem] font-medium leading-relaxed text-ink">
            {review.executive.recommendedAction}
          </p>
        </div>
      )}

      {review.buildBlockers.length > 0 && (
        <div>
          <SubHeading note="why development cannot safely start yet">Build blockers</SubHeading>
          <ul className="space-y-1.5">
            {review.buildBlockers.map((b, i) => (
              <li key={i} className="text-[0.86rem] leading-relaxed text-ink">
                <strong className="font-semibold">{b.blocker}</strong>
                {b.impact && <span className="text-ink-soft"> &mdash; {b.impact}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <SubHeading>Requirements maturity</SubHeading>
        <MaturityRadar maturity={review.maturity} />
      </div>

      {review.seniorBaOpinion && (
        <div>
          <SubHeading>Senior BA opinion</SubHeading>
          <p className="border-l-2 border-accent/50 pl-3 text-[0.9rem] leading-relaxed text-ink">
            {review.seniorBaOpinion}
          </p>
        </div>
      )}

      <p className="border-t border-rule pt-3 font-mono text-[0.62rem] leading-relaxed text-ink-faint">
        Project risk and maturity are derived in code from the score, findings and blockers. AI-assisted &mdash;
        not a sign-off.
      </p>
    </section>
  );
}

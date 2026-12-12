"use client";

import {
  CATEGORY_KEYS,
  CATEGORY_LABEL,
  CATEGORY_WEIGHTS,
  GAP_AREA_LABEL,
  SEVERITIES,
  categoryTone,
  packageBand,
  severityCounts,
  type Finding,
  type HealthReview,
} from "@/lib/health";
import { cn } from "@/lib/utils";
import { Btn } from "./primitives";
import { MaturityRadar } from "./maturity-radar";
import {
  Pill,
  SEVERITY_LABEL,
  ScoreDial,
  SubHeading,
  severityDot,
  severityTone,
  toneBar,
  toneText,
} from "./tone";

export const READINESS_TITLE = "Build Requirements Readiness Score";

/** Critical / High / Medium / Low counts - read before anyone scrolls. */
export function SeveritySummary({ review }: { review: HealthReview }) {
  const counts = severityCounts(review);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <span className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-faint">Review findings</span>
      {SEVERITIES.map((s) => (
        <a key={s} href="#findings" className="flex items-center gap-1.5 text-[0.82rem] text-ink no-underline">
          <span className={cn("h-2.5 w-2.5 rounded-full", severityDot[s])} aria-hidden />
          {SEVERITY_LABEL[s]}: <strong className="font-semibold">{counts[s]}</strong>
        </a>
      ))}
      <span className="text-[0.82rem] text-ink-soft">
        Total issues: <strong className="font-semibold text-ink">{review.findings.length}</strong>
      </span>
    </div>
  );
}

/** Score, status and key blockers - the part an executive reads. */
export function ReadinessHeadline({
  review,
  busy,
  onRun,
}: {
  review: HealthReview;
  busy: boolean;
  onRun: () => void;
}) {
  const band = packageBand(review.healthScore);
  return (
    <div className="flex flex-wrap items-start gap-5">
      <ScoreDial score={review.healthScore} tone={band.tone} />
      <div className="min-w-[14rem] flex-1">
        <span className="font-mono text-[0.66rem] uppercase tracking-[0.1em] text-ink-faint">{READINESS_TITLE}</span>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="text-[0.82rem] text-ink-soft">Status:</span>
          <span className={cn("font-display text-2xl font-bold tracking-tight", toneText[band.tone])}>
            {band.label}
          </span>
          <Pill tone={band.tone}>{band.verdict}</Pill>
        </div>
        {review.buildBlockers.length > 0 && (
          <div className="mt-2">
            <span className="text-[0.82rem] font-medium text-ink">Key blockers:</span>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-[0.84rem] leading-snug text-ink">
              {review.buildBlockers.slice(0, 4).map((b, i) => (
                <li key={i}>{b.blocker}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-2 font-mono text-[0.62rem] text-ink-faint">
          Reviewed {new Date(review.reviewedAt).toLocaleString()} · score weighted in code from ten categories
        </p>
      </div>
      <Btn variant="outline" onClick={onRun} disabled={busy}>
        {busy ? "Reviewing…" : "Re-run review"}
      </Btn>
    </div>
  );
}

function FindingList({ findings }: { findings: Finding[] }) {
  if (findings.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-rule-strong px-3 py-2.5 text-[0.82rem] text-ink-faint">
        No findings were raised.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {findings.map((f, i) => (
        <li key={i} className="rounded-md border border-rule bg-paper p-3">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[0.7rem] uppercase tracking-[0.08em] text-ink-soft">
              {GAP_AREA_LABEL[f.area]}
            </span>
            <Pill tone={severityTone[f.severity]}>{SEVERITY_LABEL[f.severity]}</Pill>
          </div>
          <p className="text-[0.86rem] leading-relaxed text-ink">{f.description}</p>
          {f.suggestion && (
            <p className="mt-1 text-[0.82rem] leading-relaxed text-ink-soft">
              <span className="font-mono text-[0.64rem] uppercase tracking-[0.08em] text-ink-faint">Add: </span>
              {f.suggestion}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function Bullets({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-[0.82rem] text-ink-faint">{empty}</p>;
  return (
    <ul className="list-disc space-y-1 pl-4 text-[0.84rem] leading-relaxed text-ink">
      {items.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ul>
  );
}

function IdLinks({ ids }: { ids: string[] }) {
  return (
    <>
      {ids.map((id) => (
        <a key={id} href={`#${id}`} className="font-mono text-[0.72rem] text-accent-ink">
          {id}
        </a>
      ))}
    </>
  );
}

/** Shown before any review exists (or while the automatic one runs). */
export function ReadinessPrompt({
  busy,
  error,
  onRun,
}: {
  busy: boolean;
  error: string | null;
  onRun: () => void;
}) {
  return (
    <section className="rounded-lg border border-accent/30 bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{READINESS_TITLE}</h2>
          <p className="mt-1 text-[0.86rem] leading-relaxed text-ink-soft">
            {busy
              ? "A senior BA reviewer is checking this package: is it ready to design, build and test from, and what will go wrong if development starts now? This takes about a minute — the draft below is ready to read meanwhile."
              : "Ask a second, independent AI reviewer to assess this package the way a senior BA would: a 0–100 readiness score, build blockers, a quality and confidence rating for every requirement, and what's missing."}
          </p>
        </div>
        <Btn variant="solid" onClick={onRun} disabled={busy}>
          {busy ? "Reviewing…" : "Run senior BA review"}
        </Btn>
      </div>
      {error && <p className="mt-3 text-[0.84rem] text-bad">{error}</p>}
    </section>
  );
}

/** Full BA view of the review. */
export function ReadinessPanel({
  review,
  stale,
  busy,
  error,
  onRun,
}: {
  review: HealthReview;
  stale: boolean;
  busy: boolean;
  error: string | null;
  onRun: () => void;
}) {
  const topRecommendation = review.recommendations[0];

  return (
    <section id="readiness" className="scroll-mt-24 rounded-lg border border-rule bg-surface p-5">
      <ReadinessHeadline review={review} busy={busy} onRun={onRun} />

      {stale && (
        <p className="mt-4 rounded-md border border-flag/40 bg-flag-wash px-3 py-2 text-[0.82rem] text-flag">
          The requirements have changed since this review. Re-run it to update the score.
        </p>
      )}
      {error && <p className="mt-3 text-[0.84rem] text-bad">{error}</p>}

      <div className="mt-5 border-t border-rule pt-4">
        <SeveritySummary review={review} />
      </div>

      {review.seniorBaOpinion && (
        <div className="mt-5">
          <SubHeading>Senior BA opinion</SubHeading>
          <p className="border-l-2 border-accent/50 pl-3 text-[0.9rem] leading-relaxed text-ink">
            {review.seniorBaOpinion}
          </p>
        </div>
      )}

      {topRecommendation && (
        <div className="mt-5 rounded-md border border-accent/30 bg-accent-wash px-3 py-2.5">
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-accent-ink">
            Top recommendation
          </span>
          <p className="mt-0.5 text-[0.9rem] font-medium leading-relaxed text-ink">{topRecommendation}</p>
        </div>
      )}

      {review.buildBlockers.length > 0 && (
        <div className="mt-7">
          <SubHeading note="why development cannot safely start">Build blockers</SubHeading>
          <ol className="space-y-2">
            {review.buildBlockers.map((b, i) => (
              <li key={i} className="rounded-md border border-bad/30 bg-bad-wash/40 p-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-[0.74rem] text-bad">{i + 1}.</span>
                  <span className="flex-1 text-[0.88rem] font-medium leading-relaxed text-ink">{b.blocker}</span>
                  <IdLinks ids={b.requirementIds} />
                </div>
                {b.impact && (
                  <p className="mt-1 pl-5 text-[0.82rem] leading-relaxed text-ink-soft">
                    <span className="font-mono text-[0.62rem] uppercase tracking-[0.08em] text-ink-faint">
                      Impact:{" "}
                    </span>
                    {b.impact}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="mt-7">
        <SubHeading note="how mature each area of the package is">Requirements maturity</SubHeading>
        <MaturityRadar maturity={review.maturity} />
      </div>

      <div className="mt-7">
        <SubHeading note="weight · score">Category scores</SubHeading>
        <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
          {CATEGORY_KEYS.map((key) => {
            const cat = review.categoryScores[key];
            const tone = categoryTone(cat.score);
            return (
              <li key={key}>
                <div className="flex items-center gap-2">
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", toneBar[tone])} aria-hidden />
                  <span className="flex-1 truncate text-[0.84rem] text-ink">
                    {CATEGORY_LABEL[key]}
                    {cat.computed && (
                      <span className="ml-1.5 font-mono text-[0.58rem] uppercase tracking-[0.08em] text-ink-faint">
                        measured
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[0.64rem] text-ink-faint">
                    {Math.round(CATEGORY_WEIGHTS[key] * 100)}%
                  </span>
                  <span className={cn("w-7 text-right font-mono text-[0.8rem] font-medium", toneText[tone])}>
                    {cat.score}
                  </span>
                </div>
                <div className="mt-1 h-1 rounded-full bg-rule">
                  <div className={cn("h-1 rounded-full", toneBar[tone])} style={{ width: `${cat.score}%` }} />
                </div>
                {cat.rationale && (
                  <p className="mt-1 text-[0.74rem] leading-snug text-ink-faint">{cat.rationale}</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div id="findings" className="mt-7 scroll-mt-24">
        <SubHeading note={`${review.findings.length} found · most severe first`}>
          Requirements review findings
        </SubHeading>
        <FindingList findings={review.findings} />
      </div>

      {review.packageIssues.length > 0 && (
        <div className="mt-7">
          <SubHeading note="duplicates, conflicts and ambiguity across requirements">Package issues</SubHeading>
          <ul className="space-y-2">
            {review.packageIssues.map((issue, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-2 text-[0.84rem] leading-relaxed text-ink">
                <Pill tone={issue.type === "ambiguity" ? "warn" : "bad"}>{issue.type}</Pill>
                <IdLinks ids={issue.requirementIds} />
                <span className="basis-full sm:basis-auto sm:flex-1">{issue.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {review.seniorBaQuestions.length > 0 && (
        <div className="mt-7">
          <SubHeading note="take these into your next stakeholder session">
            Questions a senior BA would ask
          </SubHeading>
          <ol className="space-y-2">
            {review.seniorBaQuestions.map((q, i) => (
              <li key={i} className="flex gap-3 rounded-md border border-rule bg-paper p-3">
                <span className="font-display text-[0.95rem] font-bold text-accent-ink">{i + 1}</span>
                <div>
                  <p className="text-[0.88rem] leading-relaxed text-ink">{q.question}</p>
                  {q.askWho && (
                    <p className="mt-0.5 font-mono text-[0.66rem] text-ink-faint">Ask: {q.askWho}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="mt-7 grid gap-6 sm:grid-cols-2">
        <div>
          <SubHeading>Strengths</SubHeading>
          <Bullets items={review.strengths} empty="None noted." />
        </div>
        <div>
          <SubHeading>Weaknesses</SubHeading>
          <Bullets items={review.weaknesses} empty="None noted." />
        </div>
      </div>

      {review.recommendations.length > 0 && (
        <div className="mt-6">
          <SubHeading note="most important first">Recommendations</SubHeading>
          <ol className="list-decimal space-y-1 pl-5 text-[0.84rem] leading-relaxed text-ink">
            {review.recommendations.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ol>
        </div>
      )}

      <p className="mt-6 border-t border-rule pt-3 font-mono text-[0.62rem] leading-relaxed text-ink-faint">
        AI-assisted review to guide a human BA &mdash; not a sign-off. Each requirement&rsquo;s quality and
        confidence scores appear on it below.
      </p>
    </section>
  );
}

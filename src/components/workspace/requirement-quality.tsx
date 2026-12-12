"use client";

import { CRITERION_KEYS, confidenceTone, requirementBand, type RequirementReview } from "@/lib/health";
import { cn } from "@/lib/utils";
import { Btn } from "./primitives";
import { toneText, tonePill } from "./tone";

const chipClass =
  "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[0.6rem] uppercase tracking-[0.09em] transition-opacity hover:opacity-80";

/** Quality + confidence chips shown in the requirement's header row. */
export function QualityChip({
  review,
  outdated,
  open,
  onToggle,
}: {
  review: RequirementReview;
  outdated: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const band = requirementBand(review.score);
  const cTone = confidenceTone(review.confidence);
  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cn(chipClass, outdated ? "border-rule-strong text-ink-faint" : tonePill[band.tone])}
        title={outdated ? "Requirement edited since the review" : band.verdict}
      >
        quality {review.score} · {outdated ? "outdated" : band.label}
      </button>
      {!outdated && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className={cn(chipClass, tonePill[cTone])}
          title={review.confidenceReasons.join(" · ")}
        >
          confidence {review.confidence}%
        </button>
      )}
    </>
  );
}

/** Expanded senior-BA feedback for one requirement. */
export function QualityDetails({
  review,
  outdated,
  onUseRewrite,
}: {
  review: RequirementReview;
  outdated: boolean;
  onUseRewrite: (text: string) => void;
}) {
  const band = requirementBand(review.score);
  const cTone = confidenceTone(review.confidence);
  const after = review.rewriteScore;
  return (
    <div className="mt-3 space-y-3 rounded-md border border-rule bg-paper p-3">
      {outdated && (
        <p className="font-mono text-[0.66rem] text-flag">
          This requirement was edited after the review &mdash; re-run the review to rescore it.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-faint">Quality</span>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className={cn("font-display text-lg font-bold", toneText[band.tone])}>{review.score}</span>
            <span className="font-mono text-[0.7rem] text-ink-faint">
              / 100 · {band.label} · {band.verdict}
            </span>
          </div>
        </div>
        <div>
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-faint">Confidence</span>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className={cn("font-display text-lg font-bold", toneText[cTone])}>{review.confidence}%</span>
            <span className="font-mono text-[0.7rem] text-ink-faint">that this is an agreed, stated need</span>
          </div>
          {review.confidenceReasons.length > 0 && (
            <ul className="mt-0.5 list-disc pl-4 text-[0.78rem] leading-snug text-ink-soft">
              {review.confidenceReasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-5">
        {CRITERION_KEYS.map((k) => {
          const v = review.scores[k];
          const tone = v >= 8 ? "good" : v >= 6 ? "warn" : "bad";
          return (
            <li key={k} className="flex items-baseline justify-between gap-1">
              <span className="truncate font-mono text-[0.62rem] uppercase tracking-[0.06em] text-ink-faint">
                {k}
              </span>
              <span className={cn("font-mono text-[0.74rem]", toneText[tone])}>{v}</span>
            </li>
          );
        })}
      </ul>

      {review.vagueTerms.length > 0 && (
        <p className="text-[0.8rem] text-ink-soft">
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.08em] text-flag">Vague wording: </span>
          {review.vagueTerms.map((t) => `“${t}”`).join(", ")}
          <span className="text-ink-faint"> &mdash; detected in code, not by the model</span>
        </p>
      )}

      {review.issues.length > 0 && (
        <ul className="space-y-1">
          {review.issues.map((issue, i) => (
            <li key={i} className="text-[0.82rem] leading-relaxed text-ink">
              <span className="mr-1.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-ink-faint">
                {issue.type}
              </span>{" "}
              {issue.description}
            </li>
          ))}
        </ul>
      )}

      {review.professionalRewrite && (
        <div className="rounded-md border border-accent/25 bg-accent-wash p-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-accent-ink">
              Suggested rewrite
            </span>
            {after !== null && (
              <span className="font-mono text-[0.7rem] text-ink-soft">
                Before: <span className={toneText[band.tone]}>{review.score}/100</span>
                {" → "}
                After: <span className={toneText[requirementBand(after).tone]}>{after}/100</span>
                {after > review.score && <span className="text-good"> (+{after - review.score})</span>}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[0.86rem] leading-relaxed text-ink">{review.professionalRewrite}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Btn variant="outline" onClick={() => onUseRewrite(review.professionalRewrite)}>
              Use rewrite
            </Btn>
            <span className="font-mono text-[0.62rem] text-ink-faint">
              Opens it in the editor for you to check
              {review.professionalRewrite.includes("[TBC") ? " and fill in the [TBC] values" : ""}. The
              after-score is the reviewer&rsquo;s estimate.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { editRequirementText, markReviewed, reviewCount } from "@/lib/graph";
import { normalizeModelDoc } from "@/lib/normalize";
import {
  isReviewStale,
  normalizeChallenges,
  normalizeReview,
  packageBand,
  severityCounts,
} from "@/lib/health";
import { docToMarkdown } from "@/lib/markdown";
import { clearDraft, loadDraft, saveDraft } from "@/lib/draft-store";
import type { RequirementsDoc } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChallengePanel } from "@/components/workspace/challenge-panel";
import { DocView, type DocHandlers } from "@/components/workspace/doc-view";
import { ExecutiveView } from "@/components/workspace/executive-view";
import { ExportBar } from "@/components/workspace/export-bar";
import { ImpactPanel } from "@/components/workspace/impact-panel";
import { InputPanel, type GeneratePayload } from "@/components/workspace/input-panel";
import { Btn } from "@/components/workspace/primitives";
import { ReadinessPanel, ReadinessPrompt } from "@/components/workspace/readiness-panel";
import { toneText } from "@/components/workspace/tone";

// The server proxy that holds the API key. next.config.ts picks the Vercel route
// or the PHP script to match the build.
const GENERATE_ENDPOINT = process.env.NEXT_PUBLIC_GENERATE_ENDPOINT || "/api/generate";

type CallResult = { ok: true; model: unknown } | { ok: false; error: string };

/** POST to the proxy and unwrap { model } or { error }. */
async function callProxy(body: Record<string, unknown>, fallback: string): Promise<CallResult> {
  try {
    const res = await fetch(GENERATE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok || !data || typeof data !== "object") {
      const error =
        data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
          ? (data as { error: string }).error
          : fallback;
      return { ok: false, error };
    }
    return { ok: true, model: (data as { model?: unknown }).model };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection and try again." };
  }
}

/** The package as the BA sees it now, without any previous AI review in it. */
const packageOf = (doc: RequirementsDoc) => docToMarkdown({ ...doc, review: null, challenge: null });

/** Apply a late result only if the same document is still open. */
const sameDoc = (d: RequirementsDoc | null, snapshot: RequirementsDoc): d is RequirementsDoc =>
  !!d && d.meta.generatedAt === snapshot.meta.generatedAt;

type View = "ba" | "executive";

export default function Workspace() {
  const [doc, setDoc] = useState<RequirementsDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [challenging, setChallenging] = useState(false);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [view, setView] = useState<View>("ba");
  const hydrated = useRef(false);

  // Restore the last draft from this browser (once, on mount). localStorage is
  // read here rather than in a useState initializer so it never runs during the
  // static prerender and never causes a hydration mismatch.
  useEffect(() => {
    const saved = loadDraft();
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDoc(saved);
      setRestored(true);
    }
    hydrated.current = true;
  }, []);

  // Autosave the current draft as it changes. Never clears here — only
  // "Start over" clears, so a reload can't silently drop work.
  useEffect(() => {
    if (!hydrated.current || !doc) return;
    saveDraft(doc);
  }, [doc]);

  async function generate(payload: GeneratePayload) {
    setBusy(true);
    setError(null);
    setRestored(false);
    const result = await callProxy(
      { notes: payload.notes, backlog: payload.backlog },
      "Generation failed. Try again.",
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    // The proxy returns the raw model output; the trace graph is repaired here.
    const next = normalizeModelDoc(result.model, {
      projectName: payload.projectName,
      stakeholders: payload.stakeholders,
      meetingDate: payload.meetingDate,
    });
    if (next.requirements.length === 0) {
      setError("No requirements could be extracted. Add more about what the system should actually do.");
      return;
    }
    setDoc(next);
    setView("ba");
    // Every new draft gets a senior BA review straight away.
    void runReview(next);
  }

  /** Second model pass: the Build Requirements Readiness review. */
  async function runReview(snapshot: RequirementsDoc | null = doc) {
    if (!snapshot) return;
    setReviewing(true);
    setReviewError(null);
    const result = await callProxy(
      { mode: "review", package: packageOf(snapshot) },
      "The review failed. Try again.",
    );
    setReviewing(false);
    if (!result.ok) {
      setReviewError(result.error);
      return;
    }
    const review = normalizeReview(result.model, snapshot);
    setDoc((d) => (sameDoc(d, snapshot) ? { ...d, review } : d));
  }

  /** Third model pass: the challenge session. */
  async function runChallenge() {
    if (!doc) return;
    const snapshot = doc;
    setChallenging(true);
    setChallengeError(null);
    const result = await callProxy(
      { mode: "challenge", package: packageOf(snapshot) },
      "The challenge session failed. Try again.",
    );
    setChallenging(false);
    if (!result.ok) {
      setChallengeError(result.error);
      return;
    }
    const challenge = normalizeChallenges(result.model, snapshot);
    setDoc((d) => (sameDoc(d, snapshot) ? { ...d, challenge } : d));
  }

  function startOver() {
    clearDraft();
    setRestored(false);
    setReviewError(null);
    setChallengeError(null);
    setView("ba");
    setDoc(null);
  }

  const handlers: DocHandlers = {
    editRequirement: (id, text) => setDoc((d) => (d ? editRequirementText(d, id, text) : d)),
    editStory: (id, patch) =>
      setDoc((d) =>
        d
          ? { ...d, userStories: d.userStories.map((s) => (s.id === id ? { ...s, ...patch } : s)) }
          : d,
      ),
    editCriterion: (id, patch) =>
      setDoc((d) =>
        d
          ? {
              ...d,
              acceptanceCriteria: d.acceptanceCriteria.map((a) =>
                a.id === id ? { ...a, ...patch } : a,
              ),
            }
          : d,
      ),
    editConflict: (id, patch) =>
      setDoc((d) =>
        d ? { ...d, conflicts: d.conflicts.map((c) => (c.id === id ? { ...c, ...patch } : c)) } : d,
      ),
    markReviewed: (kind, id) => setDoc((d) => (d ? markReviewed(d, kind, id) : d)),
    setCriterionTestStatus: (id, testStatus) =>
      setDoc((d) =>
        d
          ? {
              ...d,
              acceptanceCriteria: d.acceptanceCriteria.map((a) =>
                a.id === id ? { ...a, testStatus } : a,
              ),
            }
          : d,
      ),
    editLabeled: (section, id, text) =>
      setDoc((d) =>
        d
          ? { ...d, [section]: d[section].map((i) => (i.id === id ? { ...i, text: text.trim() } : i)) }
          : d,
      ),
  };

  if (!doc) {
    return <InputPanel busy={busy} error={error} onGenerate={generate} />;
  }

  const flagged = reviewCount(doc);
  const meta = doc.meta;
  const review = doc.review ?? null;
  const reviewStale = !!review && isReviewStale(doc, review);
  const band = review ? packageBand(review.healthScore) : null;
  const critical = review ? severityCounts(review).critical : 0;
  const pending = reviewing ? "…" : "—";

  return (
    <div className="space-y-6 pb-44 sm:pb-28">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
        <div>
          <h1 className="font-display text-[1.5rem] font-bold tracking-tight text-ink">
            {meta.projectName || "Requirements draft"}
          </h1>
          <p className="mt-0.5 font-mono text-[0.7rem] text-ink-faint">
            {meta.meetingDate ? `${meta.meetingDate} · ` : ""}
            draft for review · {doc.requirements.length} requirements · {doc.userStories.length}{" "}
            stories · {doc.acceptanceCriteria.length} criteria
            {flagged > 0 ? ` · ${flagged} need review` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportBar doc={doc} />
          <Btn variant="ghost" onClick={startOver}>
            Start over
          </Btn>
        </div>
      </div>

      {/* The headline numbers: what will go wrong before development starts. */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <HeadlineStat label="Requirements generated" value={String(doc.requirements.length)} />
        <HeadlineStat
          label="Build readiness score"
          value={review ? `${review.healthScore}%` : pending}
          className={band ? toneText[band.tone] : undefined}
        />
        <HeadlineStat
          label="Critical gaps found"
          value={review ? String(critical) : pending}
          className={review ? (critical > 0 ? "text-bad" : "text-good") : undefined}
        />
        <HeadlineStat
          label="Status"
          value={band ? band.label : reviewing ? "Reviewing…" : "Not reviewed"}
          className={band ? toneText[band.tone] : undefined}
        />
      </div>
      {review?.recommendations[0] && (
        <p className="-mt-3 text-[0.84rem] leading-relaxed text-ink-soft">
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-accent-ink">
            Top recommendation:{" "}
          </span>
          {review.recommendations[0]}
        </p>
      )}

      {restored && (
        <p className="font-mono text-[0.7rem] text-ink-faint">
          Restored the draft saved in this browser. &ldquo;Start over&rdquo; clears it.
        </p>
      )}

      {review && (
        <div role="tablist" aria-label="View" className="inline-flex rounded-md border border-rule-strong p-0.5">
          {(
            [
              ["ba", "BA view"],
              ["executive", "Executive view"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={cn(
                "rounded px-3 py-1 font-sans text-[0.8rem] font-medium transition-colors",
                view === key ? "bg-accent text-surface" : "text-ink-soft hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {review && view === "executive" ? (
        <ExecutiveView
          review={review}
          projectName={meta.projectName || "Requirements draft"}
          requirementCount={doc.requirements.length}
          stale={reviewStale}
        />
      ) : (
        <>
          <p className="rounded-md border border-accent/25 bg-accent-wash px-3 py-2 text-[0.82rem] leading-relaxed text-ink-soft">
            A first draft to refine, not a finished specification. Edit any requirement to see which
            stories and criteria it affects.
          </p>

          {review ? (
            <ReadinessPanel
              review={review}
              stale={reviewStale}
              busy={reviewing}
              error={reviewError}
              onRun={() => runReview()}
            />
          ) : (
            <ReadinessPrompt busy={reviewing} error={reviewError} onRun={() => runReview()} />
          )}

          <ChallengePanel
            session={doc.challenge ?? null}
            stale={!!doc.challenge && isReviewStale(doc, doc.challenge)}
            busy={challenging}
            error={challengeError}
            onRun={runChallenge}
          />

          <DocView doc={doc} handlers={handlers} />
          <ImpactPanel doc={doc} onReviewed={handlers.markReviewed} />
        </>
      )}
    </div>
  );
}

function HeadlineStat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="rounded-md border border-rule bg-surface px-3 py-2.5">
      <div className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-faint">{label}</div>
      <div className={cn("mt-0.5 font-display text-xl font-bold tracking-tight text-ink", className)}>
        {value}
      </div>
    </div>
  );
}

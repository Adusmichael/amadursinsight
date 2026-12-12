"use client";

import { COVERAGE_LABEL, PERSPECTIVE_LABEL, type ChallengeSession, type Coverage, type Tone } from "@/lib/health";
import { Btn } from "./primitives";
import { Pill } from "./tone";

const coverageTone: Record<Coverage, Tone> = {
  "not-covered": "bad",
  untestable: "bad",
  "partially-covered": "warn",
};

export function ChallengePanel({
  session,
  stale,
  busy,
  error,
  onRun,
}: {
  session: ChallengeSession | null;
  stale: boolean;
  busy: boolean;
  error: string | null;
  onRun: () => void;
}) {
  const notCovered = session?.challenges.filter((c) => c.coverage !== "partially-covered").length ?? 0;

  return (
    <section id="challenge" className="scroll-mt-24 rounded-lg border border-rule bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
            <span aria-hidden>🔍 </span>AI challenge session
          </h2>
          <p className="mt-1 text-[0.86rem] leading-relaxed text-ink-soft">
            The AI plays a difficult architect, tester, product owner, security reviewer and senior BA, and
            asks the questions your requirements don&rsquo;t answer yet.
          </p>
        </div>
        <Btn variant={session ? "outline" : "solid"} onClick={onRun} disabled={busy}>
          {busy ? "Challenging…" : session ? "Challenge again" : "Challenge this requirements package"}
        </Btn>
      </div>
      {error && <p className="mt-3 text-[0.84rem] text-bad">{error}</p>}

      {session && (
        <>
          {stale && (
            <p className="mt-4 rounded-md border border-flag/40 bg-flag-wash px-3 py-2 text-[0.82rem] text-flag">
              The requirements have changed since this session. Challenge again to refresh it.
            </p>
          )}
          <p className="mt-4 font-mono text-[0.66rem] text-ink-faint">
            {session.challenges.length} challenges · {notCovered} not covered or untestable
          </p>
          <ul className="mt-2 space-y-2">
            {session.challenges.map((c, i) => (
              <li key={i} className="rounded-md border border-rule bg-paper p-3">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[0.66rem] uppercase tracking-[0.08em] text-ink-faint">
                    {PERSPECTIVE_LABEL[c.perspective]}
                  </span>
                  <Pill tone={coverageTone[c.coverage]}>{COVERAGE_LABEL[c.coverage]}</Pill>
                  {c.requirementIds.map((id) => (
                    <a key={id} href={`#${id}`} className="font-mono text-[0.72rem] text-accent-ink">
                      {id}
                    </a>
                  ))}
                </div>
                <p className="text-[0.92rem] font-medium leading-relaxed text-ink">{c.challenge}</p>
                {c.explanation && (
                  <p className="mt-0.5 text-[0.82rem] leading-relaxed text-ink-soft">{c.explanation}</p>
                )}
                {c.suggestedRequirement && (
                  <p className="mt-1.5 text-[0.82rem] leading-relaxed text-ink">
                    <span className="font-mono text-[0.62rem] uppercase tracking-[0.08em] text-accent-ink">
                      To close it:{" "}
                    </span>
                    {c.suggestedRequirement}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

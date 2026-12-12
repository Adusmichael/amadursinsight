"use client";

import { useState } from "react";
import { SAMPLE_SCENARIOS } from "@/lib/sample-notes";
import { Btn, FieldLabel } from "./primitives";
import { GenerationProgress } from "./generation-progress";

const MIN_CHARS = 40;
const MAX_CHARS = 15000;

const MAX_BACKLOG_CHARS = 15000;

export interface GeneratePayload {
  notes: string;
  projectName: string;
  stakeholders: string;
  meetingDate: string;
  backlog: string;
}

const fieldClass =
  "h-9 w-full rounded-md border border-rule-strong bg-paper px-2 font-sans text-[0.85rem] text-ink focus:border-accent focus:outline-none";

export function InputPanel({
  busy,
  error,
  onGenerate,
}: {
  busy: boolean;
  error?: string | null;
  onGenerate: (payload: GeneratePayload) => void;
}) {
  const [notes, setNotes] = useState("");
  const [projectName, setProjectName] = useState("");
  const [stakeholders, setStakeholders] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [backlog, setBacklog] = useState("");

  const count = notes.length;
  const tooLong = count > MAX_CHARS;
  const backlogTooLong = backlog.length > MAX_BACKLOG_CHARS;
  const canGenerate = count >= MIN_CHARS && !tooLong && !backlogTooLong && !busy;

  let counter: React.ReactNode;
  if (tooLong) {
    counter = (
      <span className="text-flag">
        {count.toLocaleString()} / {MAX_CHARS.toLocaleString()} &mdash; trim to generate
      </span>
    );
  } else if (count < MIN_CHARS) {
    counter = <span>Add a little more detail &mdash; {count}/{MIN_CHARS} characters</span>;
  } else {
    counter = <span>{count.toLocaleString()} characters</span>;
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <span className="font-mono text-[0.66rem] uppercase tracking-[0.16em] text-accent-ink">
            AmadursInsight: The AI Requirements Analyst
          </span>
          <h1 className="mt-1 font-display text-[1.6rem] font-bold leading-tight tracking-tight text-ink sm:text-[2rem]">
            Paste stakeholder notes.
            <br />
            Get build-ready requirements.
          </h1>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-ink-soft">
            Then an AI senior Business Analyst reviews the package and tells you what will go wrong
            before development starts. Like having a senior BA review your work in minutes.
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-x-5 gap-y-1 text-[0.84rem] text-ink md:grid-cols-1">
          {[
            "Requirements",
            "User stories",
            "Acceptance criteria",
            "Traceability",
            "Quality & confidence scores",
            "Gap analysis",
            "Build readiness review",
          ].map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <span className="text-good" aria-hidden>
                ✓
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg border border-rule bg-surface p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <FieldLabel>Meeting notes</FieldLabel>
          <select
            value=""
            onChange={(event) => {
              const scenario = SAMPLE_SCENARIOS.find((s) => s.id === event.target.value);
              if (scenario) setNotes(scenario.notes);
            }}
            aria-label="Load a sample scenario"
            className="cursor-pointer rounded border-none bg-transparent font-mono text-[0.7rem] text-accent-ink underline-offset-2 hover:underline focus:outline-none focus-visible:underline"
          >
            <option value="">Load a sample&hellip;</option>
            {SAMPLE_SCENARIOS.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.label}
              </option>
            ))}
          </select>
        </div>

        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={12}
          placeholder="Paste your meeting notes here&hellip;"
          className="w-full resize-y rounded-md border border-rule-strong bg-paper p-3 font-sans text-[0.9rem] leading-relaxed text-ink focus:border-accent focus:outline-none"
        />
        <div className="mt-1.5 font-mono text-[0.68rem] text-ink-faint">{counter}</div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <FieldLabel>Project (optional)</FieldLabel>
            <input
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block">
            <FieldLabel>Stakeholders (optional)</FieldLabel>
            <input
              value={stakeholders}
              onChange={(event) => setStakeholders(event.target.value)}
              placeholder="comma separated"
              className={fieldClass}
            />
          </label>
          <label className="block">
            <FieldLabel>Meeting date (optional)</FieldLabel>
            <input
              type="date"
              value={meetingDate}
              onChange={(event) => setMeetingDate(event.target.value)}
              className={fieldClass}
            />
          </label>
        </div>

        <div className="mt-4 border-t border-rule pt-4">
          <FieldLabel>Existing backlog / tickets (optional)</FieldLabel>
          <p className="mt-0.5 mb-2 text-[0.78rem] leading-relaxed text-ink-faint">
            Paste ticket titles or a CSV export. Anything here that contradicts the notes above
            &mdash; or contradicts itself &mdash; is surfaced as a Conflict, never silently resolved.
          </p>
          <textarea
            value={backlog}
            onChange={(event) => setBacklog(event.target.value)}
            rows={5}
            placeholder="e.g. rows from Backlog_Export_Conflicting_Tickets.csv&hellip;"
            className="w-full resize-y rounded-md border border-rule-strong bg-paper p-3 font-mono text-[0.82rem] leading-relaxed text-ink focus:border-accent focus:outline-none"
          />
          {backlogTooLong && (
            <p className="mt-1 font-mono text-[0.68rem] text-flag">
              {backlog.length.toLocaleString()} / {MAX_BACKLOG_CHARS.toLocaleString()} &mdash; trim to generate
            </p>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-md border border-flag/40 bg-flag-wash px-3 py-2 text-[0.82rem] text-flag">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Btn
            variant="solid"
            disabled={!canGenerate}
            className="h-9 px-4"
            onClick={() => onGenerate({ notes, projectName, stakeholders, meetingDate, backlog })}
          >
            {busy ? "Generating…" : "Generate requirements"}
          </Btn>
          {!busy && (
            <span className="max-w-sm font-mono text-[0.64rem] leading-relaxed text-ink-faint">
              Notes are sent to an AI model for extraction and are not stored. Don&rsquo;t paste
              anything confidential.
            </span>
          )}
        </div>

        {busy && <GenerationProgress />}
      </div>
    </div>
  );
}

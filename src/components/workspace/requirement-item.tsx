"use client";

import { useState } from "react";
import { REQUIREMENT_KIND_LABEL, type Requirement } from "@/lib/types";
import type { RequirementReview } from "@/lib/health";
import { Btn, EditedPill, IdTag, MetaTag, editorFieldClass } from "./primitives";
import { QualityChip, QualityDetails } from "./requirement-quality";

export function RequirementItem({
  requirement,
  review,
  onEdit,
}: {
  requirement: Requirement;
  /** senior BA review of this requirement, once one has been run */
  review?: RequirementReview;
  onEdit: (id: string, text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(requirement.text);
  const [showQuality, setShowQuality] = useState(false);
  const outdated = !!review && review.reviewedText !== requirement.text;

  function open(text = requirement.text) {
    setDraft(text);
    setEditing(true);
  }
  function save() {
    onEdit(requirement.id, draft);
    setEditing(false);
  }
  function cancel() {
    setDraft(requirement.text);
    setEditing(false);
  }

  return (
    <li id={requirement.id} className="scroll-mt-24 rounded-md border border-rule bg-surface p-4">
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <IdTag>{requirement.id}</IdTag>
        <MetaTag>{REQUIREMENT_KIND_LABEL[requirement.kind]}</MetaTag>
        {requirement.status === "edited" && <EditedPill />}
        {review && (
          <QualityChip
            review={review}
            outdated={outdated}
            open={showQuality}
            onToggle={() => setShowQuality((v) => !v)}
          />
        )}
        <span className="flex-1" />
        {!editing && (
          <Btn variant="ghost" onClick={() => open()}>
            Edit
          </Btn>
        )}
      </div>

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={3}
            autoFocus
            className={editorFieldClass}
          />
          <div className="flex gap-2">
            <Btn variant="solid" onClick={save}>
              Save
            </Btn>
            <Btn variant="outline" onClick={cancel}>
              Cancel
            </Btn>
          </div>
          <p className="font-mono text-[0.68rem] leading-relaxed text-ink-faint">
            Saving a changed requirement flags its user stories and acceptance criteria for review.
          </p>
        </div>
      ) : (
        <p className="text-[0.92rem] leading-relaxed text-ink">{requirement.text}</p>
      )}

      {review && showQuality && (
        <QualityDetails
          review={review}
          outdated={outdated}
          onUseRewrite={(text) => {
            open(text);
            setShowQuality(false);
          }}
        />
      )}
    </li>
  );
}

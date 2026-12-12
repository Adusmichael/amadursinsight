import {
  REQUIREMENT_KIND_LABEL,
  PRIORITY_LABEL,
  TEST_STATUS_LABEL,
  criterionStatement,
  storyStatement,
  type RequirementsDoc,
} from "./types";
import {
  CATEGORY_KEYS,
  CATEGORY_LABEL,
  COVERAGE_LABEL,
  GAP_AREA_LABEL,
  MATURITY_KEYS,
  MATURITY_LABEL,
  packageBand,
  requirementBand,
  severityCounts,
} from "./health";

/** Serialise the document to Markdown for copy / download (spec FR9). */
export function docToMarkdown(doc: RequirementsDoc): string {
  const lines: string[] = [];
  const { meta } = doc;

  lines.push(`# ${meta.projectName || "Requirements draft"}`);
  lines.push("");
  const facts: string[] = [];
  if (meta.meetingDate) facts.push(`**Meeting date:** ${meta.meetingDate}`);
  if (meta.stakeholders.length) facts.push(`**Stakeholders:** ${meta.stakeholders.join(", ")}`);
  facts.push(`**Generated:** ${meta.generatedAt.slice(0, 10)} · draft for review`);
  lines.push(facts.join("  \n"));
  lines.push("");

  lines.push("## Business goals");
  lines.push("");
  if (doc.businessGoals.length === 0) {
    lines.push("_None stated in the notes._");
  } else {
    for (const g of doc.businessGoals) lines.push(`- **${g.id}** ${g.text}`);
  }
  lines.push("");

  lines.push("## Requirements");
  lines.push("");
  for (const r of doc.requirements) {
    const flag = r.status === "edited" ? " _(edited)_" : "";
    lines.push(`- **${r.id}** (${REQUIREMENT_KIND_LABEL[r.kind]}) ${r.text}${flag}`);
  }
  lines.push("");

  lines.push("## Conflicts");
  lines.push("");
  if (doc.conflicts.length === 0) {
    lines.push("_None found between the notes and any backlog provided._");
  } else {
    for (const c of doc.conflicts) {
      lines.push(`- **${c.id}** ${c.description}`);
      if (c.involves.length) lines.push(`  - Involves: ${c.involves.join(" · ")}`);
      lines.push(`  - Resolve by: ${c.recommendation}`);
    }
  }
  lines.push("");

  lines.push("## User stories");
  lines.push("");
  for (const s of doc.userStories) {
    const flag = s.status === "review-needed" ? " _(review needed)_" : "";
    const priority = s.priority === "unset" ? "" : ` · ${PRIORITY_LABEL[s.priority]}`;
    lines.push(`- **${s.id}** (from ${s.derivedFrom}${priority}) ${storyStatement(s)}${flag}`);
  }
  lines.push("");

  lines.push("## Acceptance criteria");
  lines.push("");
  for (const a of doc.acceptanceCriteria) {
    const flag = a.status === "review-needed" ? " _(review needed)_" : "";
    const test = ` [${TEST_STATUS_LABEL[a.testStatus]}]`;
    lines.push(`- **${a.id}** (${a.storyId})${test} ${criterionStatement(a)}${flag}`);
  }
  lines.push("");

  for (const [heading, items] of [
    ["Risks", doc.risks],
    ["Assumptions", doc.assumptions],
    ["Open questions", doc.openQuestions],
  ] as const) {
    lines.push(`## ${heading}`);
    lines.push("");
    if (items.length === 0) {
      lines.push("_None recorded._");
    } else {
      for (const item of items) lines.push(`- **${item.id}** ${item.text}`);
    }
    lines.push("");
  }

  const review = doc.review;
  if (review) {
    const band = packageBand(review.healthScore);
    const counts = severityCounts(review);
    lines.push("## Build Requirements Readiness Score");
    lines.push("");
    lines.push(`**${review.healthScore}/100** · Status: **${band.label}** — ${band.verdict}  `);
    lines.push(`_AI-assisted senior BA review, ${review.reviewedAt.slice(0, 10)}. Not a sign-off._`);
    lines.push("");
    lines.push(
      `Review findings: Critical ${counts.critical} · High ${counts.high} · Medium ${counts.medium} · ` +
        `Low ${counts.low} · Total ${review.findings.length}`,
    );
    if (review.readiness) {
      lines.push("");
      lines.push(review.readiness);
    }
    lines.push("");
    if (review.buildBlockers.length) {
      lines.push("### Build blockers");
      lines.push("");
      review.buildBlockers.forEach((b, i) => {
        lines.push(`${i + 1}. **${b.blocker}**${b.impact ? `  \n   _Impact:_ ${b.impact}` : ""}`);
      });
      lines.push("");
    }
    if (review.seniorBaOpinion) {
      lines.push("### Senior BA opinion");
      lines.push("");
      lines.push(review.seniorBaOpinion);
      lines.push("");
    }
    const exec = review.executive;
    if (exec.topRisks.length || exec.decisionsRequired.length || exec.recommendedAction) {
      lines.push("### Executive summary");
      lines.push("");
      if (exec.topRisks.length) lines.push(`**Top risks:** ${exec.topRisks.join("; ")}  `);
      if (exec.decisionsRequired.length) {
        lines.push(`**Decisions required (${exec.decisionsRequired.length}):** ${exec.decisionsRequired.join("; ")}  `);
      }
      if (exec.recommendedAction) lines.push(`**Recommended action:** ${exec.recommendedAction}`);
      lines.push("");
    }
    lines.push("### Requirements maturity");
    lines.push("");
    lines.push(MATURITY_KEYS.map((k) => `${MATURITY_LABEL[k]} ${review.maturity[k]}`).join(" · "));
    lines.push("");
    lines.push("| Category | Score | Rationale |");
    lines.push("|---|---|---|");
    for (const key of CATEGORY_KEYS) {
      const c = review.categoryScores[key];
      const label = `${CATEGORY_LABEL[key]}${c.computed ? " (measured)" : ""}`;
      lines.push(`| ${label} | ${c.score} | ${c.rationale.replace(/\|/g, "/")} |`);
    }
    lines.push("");
    if (review.findings.length) {
      lines.push("### Requirements review findings");
      lines.push("");
      for (const g of review.findings) {
        const add = g.suggestion ? ` — _Add:_ ${g.suggestion}` : "";
        lines.push(`- **${GAP_AREA_LABEL[g.area]}** (${g.severity}) ${g.description}${add}`);
      }
      lines.push("");
    }
    if (review.seniorBaQuestions.length) {
      lines.push("### Questions a senior BA would ask");
      lines.push("");
      review.seniorBaQuestions.forEach((q, i) =>
        lines.push(`${i + 1}. ${q.question}${q.askWho ? ` _(ask: ${q.askWho})_` : ""}`),
      );
      lines.push("");
    }
    if (review.recommendations.length) {
      lines.push("### Recommendations");
      lines.push("");
      review.recommendations.forEach((r, i) => lines.push(`${i + 1}. ${r}`));
      lines.push("");
    }
    if (review.requirementReviews.length) {
      lines.push("### Requirement quality");
      lines.push("");
      for (const r of review.requirementReviews) {
        const after = r.rewriteScore !== null ? ` → ${r.rewriteScore}/100 after rewrite` : "";
        const rewrite = r.professionalRewrite ? ` — _Suggested:_ ${r.professionalRewrite}` : "";
        lines.push(
          `- **${r.requirementId}** quality ${r.score}/100 (${requirementBand(r.score).label})${after}` +
            ` · confidence ${r.confidence}%${rewrite}`,
        );
      }
      lines.push("");
    }
  }

  const challenge = doc.challenge;
  if (challenge?.challenges.length) {
    lines.push("## AI challenge session");
    lines.push("");
    for (const c of challenge.challenges) {
      const ids = c.requirementIds.length ? ` (${c.requirementIds.join(", ")})` : "";
      lines.push(`- **${c.challenge}** — ${COVERAGE_LABEL[c.coverage]}${ids}`);
      if (c.explanation) lines.push(`  - ${c.explanation}`);
      if (c.suggestedRequirement) lines.push(`  - _To close it:_ ${c.suggestedRequirement}`);
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}

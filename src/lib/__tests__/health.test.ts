import { describe, expect, it } from "vitest";
import {
  CATEGORY_KEYS,
  CATEGORY_WEIGHTS,
  executiveRatings,
  findVagueTerms,
  isReviewStale,
  measureTraceability,
  normalizeChallenges,
  normalizeReview,
  packageBand,
  requirementBand,
  severityCounts,
} from "../health";
import { editRequirementText } from "../graph";
import { docToMarkdown } from "../markdown";
import { SAMPLE_DOC } from "../sample";

const allCategories = (score: number) =>
  Object.fromEntries(CATEGORY_KEYS.map((k) => [k, { score, rationale: `${k} rationale` }]));

const allCriteria = (v: number) => ({
  clarity: v,
  completeness: v,
  consistency: v,
  unambiguity: v,
  feasibility: v,
  necessity: v,
  testability: v,
  traceability: v,
  atomicity: v,
  measurability: v,
});

describe("bands", () => {
  it("weights sum to 100%", () => {
    const total = Object.values(CATEGORY_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 10);
  });

  it("maps package scores to the traffic-light statuses", () => {
    expect(packageBand(95)).toMatchObject({ label: "Build Ready", verdict: "Ready for development", tone: "good" });
    expect(packageBand(84)).toMatchObject({ label: "Nearly Ready", tone: "good" });
    expect(packageBand(72)).toMatchObject({ label: "Needs Review", tone: "warn" });
    expect(packageBand(65)).toMatchObject({ label: "At Risk", tone: "bad" });
    expect(packageBand(49)).toMatchObject({ label: "Not Ready", tone: "bad" });
  });

  it("maps requirement scores to quality ratings", () => {
    expect(requirementBand(90).label).toBe("Excellent");
    expect(requirementBand(55).label).toBe("Poor");
    expect(requirementBand(32).label).toBe("Critical");
  });
});

describe("findVagueTerms", () => {
  it("flags the classic untestable words", () => {
    expect(findVagueTerms("The system should be fast and easy to use.")).toEqual(["fast", "easy"]);
    expect(findVagueTerms("Must be user-friendly and intuitive")).toEqual(["user-friendly", "intuitive"]);
    expect(findVagueTerms("Submit in around 3 seconds")).toEqual(["around"]);
  });

  it("does not flag words that merely contain a vague term", () => {
    expect(findVagueTerms("Breakfast orders are fasted through the simplest-path API")).toEqual([]);
    expect(findVagueTerms("Submit within 3 seconds for 95% of requests")).toEqual([]);
  });
});

describe("measureTraceability", () => {
  it("scores the sample's connected graph from code, not the model", () => {
    const t = measureTraceability(SAMPLE_DOC);
    expect(t.computed).toBe(true);
    expect(t.score).toBeGreaterThan(0);
    expect(t.score).toBeLessThanOrEqual(100);
  });

  it("scores zero when there are no functional requirements", () => {
    const doc = { ...SAMPLE_DOC, requirements: SAMPLE_DOC.requirements.filter((r) => r.kind !== "functional") };
    expect(measureTraceability(doc).score).toBe(0);
  });
});

describe("normalizeReview", () => {
  const firstId = SAMPLE_DOC.requirements[0].id;

  it("computes the overall score itself and overrides the model's traceability", () => {
    const review = normalizeReview(
      {
        categoryScores: allCategories(80),
        requirementReviews: [],
        gaps: [],
        packageIssues: [],
        strengths: [],
        weaknesses: [],
        recommendations: [],
        readiness: "",
      },
      SAMPLE_DOC,
    );
    const traced = measureTraceability(SAMPLE_DOC).score;
    expect(review.categoryScores.traceability.score).toBe(traced);
    expect(review.healthScore).toBe(Math.round(80 * 0.9 + traced * 0.1));
  });

  it("clamps out-of-range scores and ignores reviews of unknown or repeated ids", () => {
    const review = normalizeReview(
      {
        categoryScores: { ...allCategories(50), functionalCompleteness: { score: 250, rationale: "" } },
        requirementReviews: [
          { requirementId: "NOPE", scores: allCriteria(5), issues: [], professionalRewrite: "x" },
          { requirementId: firstId, scores: { ...allCriteria(7), clarity: 99 }, issues: [], professionalRewrite: "y" },
          { requirementId: firstId, scores: allCriteria(1), issues: [], professionalRewrite: "dup" },
        ],
      },
      SAMPLE_DOC,
    );
    expect(review.categoryScores.functionalCompleteness.score).toBe(100);
    expect(review.requirementReviews).toHaveLength(1);
    expect(review.requirementReviews[0].scores.clarity).toBe(10);
    // mean of (10 + 9 * 7) / 10 = 7.3 -> 73
    expect(review.requirementReviews[0].score).toBe(73);
    expect(review.requirementReviews[0].professionalRewrite).toBe("y");
  });

  it("orders findings by severity and coerces unknown enums", () => {
    const review = normalizeReview(
      {
        categoryScores: allCategories(70),
        findings: [
          { area: "reporting", severity: "low", description: "Report frequency undefined", suggestion: "" },
          { area: "security", severity: "critical", description: "No authentication", suggestion: "" },
          { area: "mystery", severity: "high", description: "No audit trail", suggestion: "Add audit logging" },
        ],
      },
      SAMPLE_DOC,
    );
    expect(review.findings.map((g) => g.severity)).toEqual(["critical", "high", "low"]);
    expect(review.findings[1].area).toBe("other");
    expect(severityCounts(review)).toEqual({ critical: 1, high: 1, medium: 0, low: 1 });
  });

  it("scores confidence and the rewrite, and fills radar traceability from the measured value", () => {
    const review = normalizeReview(
      {
        categoryScores: allCategories(70),
        maturity: { functional: 90, security: 140 },
        requirementReviews: [
          {
            requirementId: firstId,
            scores: allCriteria(4),
            confidence: 43,
            confidenceReasons: ["Target described as 'around'"],
            professionalRewrite: "The system shall ...",
            rewriteScores: allCriteria(8),
          },
        ],
      },
      SAMPLE_DOC,
    );
    const r = review.requirementReviews[0];
    expect(r.confidence).toBe(43);
    expect(r.score).toBe(40);
    expect(r.rewriteScore).toBe(80);
    expect(review.maturity.security).toBe(100);
    expect(review.maturity.accessibility).toBe(0);
    expect(review.maturity.traceability).toBe(review.categoryScores.traceability.score);
  });

  it("derives executive ratings in code", () => {
    const weak = normalizeReview(
      {
        categoryScores: allCategories(50),
        buildBlockers: [{ blocker: "Mandatory fields not defined", impact: "Validation cannot be built" }],
        executive: { topRisks: ["Security absent"], decisionsRequired: ["A", "B", "C", "D"], recommendedAction: "Workshop" },
      },
      SAMPLE_DOC,
    );
    expect(executiveRatings(weak)).toMatchObject({ projectRisk: "High", maturity: "Low", criticalDecisions: 4 });
    expect(weak.buildBlockers[0].impact).toBe("Validation cannot be built");

    const strong = normalizeReview({ categoryScores: allCategories(100) }, SAMPLE_DOC);
    const ratings = executiveRatings(strong);
    expect(ratings.projectRisk).toBe(strong.healthScore >= 80 ? "Low" : "Medium");
  });

  it("goes stale when a requirement is edited", () => {
    const review = normalizeReview({ categoryScores: allCategories(70) }, SAMPLE_DOC);
    const doc = { ...SAMPLE_DOC, review };
    expect(isReviewStale(doc, review)).toBe(false);
    const edited = editRequirementText(doc, firstId, "A completely different requirement.");
    expect(isReviewStale(edited, review)).toBe(true);
  });

  it("is exported in the Markdown", () => {
    const review = normalizeReview(
      {
        categoryScores: allCategories(85),
        recommendations: ["Define performance targets"],
        buildBlockers: [{ blocker: "Spine no-match behaviour undefined", impact: "Flow cannot be completed" }],
      },
      SAMPLE_DOC,
    );
    const md = docToMarkdown({ ...SAMPLE_DOC, review });
    expect(md).toContain("## Build Requirements Readiness Score");
    expect(md).toContain("### Build blockers");
    expect(md).toContain("1. Define performance targets");
    expect(md).toContain("Traceability (measured)");
  });
});

describe("normalizeReview without strict schema", () => {
  it("accepts numbers sent as strings and the legacy 'gaps' key", () => {
    const review = normalizeReview(
      {
        categoryScores: Object.fromEntries(CATEGORY_KEYS.map((k) => [k, { score: "80", rationale: "" }])),
        gaps: [{ area: "security", severity: "critical", description: "No authentication" }],
        requirementReviews: [{ requirementId: SAMPLE_DOC.requirements[0].id, confidence: "72%", scores: {} }],
      },
      SAMPLE_DOC,
    );
    expect(review.categoryScores.functionalCompleteness.score).toBe(80);
    expect(review.findings).toHaveLength(1);
    expect(review.requirementReviews[0].confidence).toBe(72);
    expect(review.requirementReviews[0].score).toBe(0);
  });
});

describe("normalizeChallenges", () => {
  it("keeps known ids, orders uncovered first and drops blanks", () => {
    const session = normalizeChallenges(
      {
        challenges: [
          { perspective: "tester", challenge: "Is R3 testable?", coverage: "partially-covered", requirementIds: ["R3", "R99"] },
          { perspective: "nobody", challenge: "What if Spine is offline?", coverage: "not-covered", requirementIds: [] },
          { perspective: "architect", challenge: "", coverage: "not-covered" },
        ],
      },
      SAMPLE_DOC,
    );
    expect(session.challenges.map((c) => c.challenge)).toEqual(["What if Spine is offline?", "Is R3 testable?"]);
    expect(session.challenges[0].perspective).toBe("senior-ba");
    expect(session.challenges[1].requirementIds).toEqual(["R3"]);
    expect(isReviewStale(SAMPLE_DOC, session)).toBe(false);
  });
});

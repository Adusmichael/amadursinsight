/**
 * Build Requirements Readiness Score - a second, differently prompted model
 * pass that reviews the whole package the way a senior BA would - plus the
 * optional "challenge" pass that probes it for uncovered scenarios.
 *
 * The model supplies judgement (category and maturity scores, per-requirement
 * criteria and confidence, findings, blockers, questions). Anything code can
 * measure, code measures instead of trusting the model: the weighted overall
 * score, every band and status, per-requirement and after-rewrite scores, the
 * traceability category (from the real trace graph), vague-term detection, the
 * severity summary and the executive risk / maturity ratings.
 */

import type { RequirementsDoc } from "./types";

/** Bump when the stored review shape changes; older saved reviews are dropped. */
export const REVIEW_VERSION = 2;

// ---------- categories & weights ----------

export type CategoryKey =
  | "functionalCompleteness"
  | "requirementQuality"
  | "nonFunctionalCoverage"
  | "traceability"
  | "testability"
  | "stakeholderAlignment"
  | "riskIdentification"
  | "assumptions"
  | "constraints"
  | "implementationReadiness";

/** Weights sum to 1. Order is display order. */
export const CATEGORY_WEIGHTS: Record<CategoryKey, number> = {
  functionalCompleteness: 0.2,
  requirementQuality: 0.15,
  nonFunctionalCoverage: 0.15,
  traceability: 0.1,
  testability: 0.1,
  stakeholderAlignment: 0.1,
  riskIdentification: 0.05,
  assumptions: 0.05,
  constraints: 0.05,
  implementationReadiness: 0.05,
};

export const CATEGORY_KEYS = Object.keys(CATEGORY_WEIGHTS) as CategoryKey[];

export const CATEGORY_LABEL: Record<CategoryKey, string> = {
  functionalCompleteness: "Functional completeness",
  requirementQuality: "Requirement quality",
  nonFunctionalCoverage: "Non-functional coverage",
  traceability: "Traceability",
  testability: "Testability",
  stakeholderAlignment: "Stakeholder alignment",
  riskIdentification: "Risk identification",
  assumptions: "Assumptions",
  constraints: "Constraints",
  implementationReadiness: "Implementation readiness",
};

export type CriterionKey =
  | "clarity"
  | "completeness"
  | "consistency"
  | "unambiguity"
  | "feasibility"
  | "necessity"
  | "testability"
  | "traceability"
  | "atomicity"
  | "measurability";

export const CRITERION_KEYS: CriterionKey[] = [
  "clarity",
  "completeness",
  "consistency",
  "unambiguity",
  "feasibility",
  "necessity",
  "testability",
  "traceability",
  "atomicity",
  "measurability",
];

/** Maturity radar axes. Traceability is filled from the measured category. */
export type MaturityKey =
  | "functional"
  | "businessRules"
  | "performance"
  | "security"
  | "accessibility"
  | "compliance"
  | "dataPrivacy"
  | "integration"
  | "reporting"
  | "errorHandling"
  | "traceability";

export const MATURITY_KEYS: MaturityKey[] = [
  "functional",
  "businessRules",
  "performance",
  "security",
  "accessibility",
  "compliance",
  "dataPrivacy",
  "integration",
  "reporting",
  "errorHandling",
  "traceability",
];

export const MATURITY_LABEL: Record<MaturityKey, string> = {
  functional: "Functional",
  businessRules: "Business rules",
  performance: "Performance",
  security: "Security",
  accessibility: "Accessibility",
  compliance: "Compliance",
  dataPrivacy: "Data privacy",
  integration: "Integration",
  reporting: "Reporting",
  errorHandling: "Error handling",
  traceability: "Traceability",
};

export const GAP_AREAS = [
  "performance",
  "security",
  "audit-logging",
  "accessibility",
  "availability",
  "data-privacy",
  "compliance",
  "reporting",
  "integration",
  "error-handling",
  "business-rule",
  "functional",
  "acceptance-criteria",
  "stakeholder",
  "other",
] as const;
export type GapArea = (typeof GAP_AREAS)[number];

export const GAP_AREA_LABEL: Record<GapArea, string> = {
  performance: "Performance",
  security: "Security",
  "audit-logging": "Audit logging",
  accessibility: "Accessibility",
  availability: "Availability",
  "data-privacy": "Data privacy",
  compliance: "Compliance",
  reporting: "Reporting",
  integration: "Integration",
  "error-handling": "Error handling",
  "business-rule": "Business rules",
  functional: "Functional",
  "acceptance-criteria": "Acceptance criteria",
  stakeholder: "Stakeholders",
  other: "Other",
};

export type Severity = "critical" | "high" | "medium" | "low";
export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

const ISSUE_TYPES = [
  "ambiguity",
  "testability",
  "measurability",
  "atomicity",
  "completeness",
  "feasibility",
  "consistency",
  "assumption",
] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

const PACKAGE_ISSUE_TYPES = ["duplicate", "conflict", "ambiguity"] as const;
export type PackageIssueType = (typeof PACKAGE_ISSUE_TYPES)[number];

// ---------- review shape ----------

export interface CategoryScore {
  score: number;
  rationale: string;
  /** true when the score was measured in code rather than judged by the model */
  computed: boolean;
}

export interface RequirementReview {
  requirementId: string;
  /** the requirement text the review was made against - detects later edits */
  reviewedText: string;
  scores: Record<CriterionKey, number>;
  /** 0-100, the mean of the ten criteria */
  score: number;
  /** 0-100: how sure the reviewer is that this requirement reflects an agreed need */
  confidence: number;
  confidenceReasons: string[];
  strengths: string[];
  weaknesses: string[];
  issues: { type: IssueType; description: string }[];
  /** vague words found in code, independent of the model */
  vagueTerms: string[];
  professionalRewrite: string;
  /** 0-100, the same ten criteria applied to the rewrite; null if no rewrite */
  rewriteScore: number | null;
}

export interface Finding {
  area: GapArea;
  severity: Severity;
  description: string;
  suggestion: string;
}

export interface PackageIssue {
  type: PackageIssueType;
  requirementIds: string[];
  description: string;
}

export interface BuildBlocker {
  blocker: string;
  impact: string;
  requirementIds: string[];
}

export interface SeniorBaQuestion {
  question: string;
  askWho: string;
}

export interface HealthReview {
  version: number;
  reviewedAt: string;
  /** fingerprint of the package when reviewed; differs => the review is stale */
  fingerprint: string;
  healthScore: number;
  categoryScores: Record<CategoryKey, CategoryScore>;
  maturity: Record<MaturityKey, number>;
  requirementReviews: RequirementReview[];
  findings: Finding[];
  packageIssues: PackageIssue[];
  buildBlockers: BuildBlocker[];
  seniorBaQuestions: SeniorBaQuestion[];
  seniorBaOpinion: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  readiness: string;
  executive: {
    topRisks: string[];
    decisionsRequired: string[];
    recommendedAction: string;
  };
}

// ---------- challenge session ----------

export const PERSPECTIVES = [
  "architect",
  "tester",
  "product-owner",
  "senior-ba",
  "security",
  "end-user",
  "operations",
] as const;
export type Perspective = (typeof PERSPECTIVES)[number];

export const PERSPECTIVE_LABEL: Record<Perspective, string> = {
  architect: "Architect",
  tester: "Tester",
  "product-owner": "Product owner",
  "senior-ba": "Senior BA",
  security: "Security",
  "end-user": "End user",
  operations: "Operations",
};

export type Coverage = "not-covered" | "partially-covered" | "untestable";
const COVERAGES: Coverage[] = ["not-covered", "partially-covered", "untestable"];

export const COVERAGE_LABEL: Record<Coverage, string> = {
  "not-covered": "Not covered",
  "partially-covered": "Partially covered",
  untestable: "Cannot be tested",
};

export interface Challenge {
  perspective: Perspective;
  challenge: string;
  coverage: Coverage;
  explanation: string;
  requirementIds: string[];
  suggestedRequirement: string;
}

export interface ChallengeSession {
  version: number;
  challengedAt: string;
  fingerprint: string;
  challenges: Challenge[];
}

// ---------- bands ----------

export type Tone = "good" | "warn" | "bad";

export interface Band {
  label: string;
  verdict: string;
  tone: Tone;
}

/** Package-level traffic light, phrased for executives and PMs. */
export function packageBand(score: number): Band {
  if (score >= 90) return { label: "Build Ready", verdict: "Ready for development", tone: "good" };
  if (score >= 80) return { label: "Nearly Ready", verdict: "Minor refinement required", tone: "good" };
  if (score >= 70) return { label: "Needs Review", verdict: "Review before build", tone: "warn" };
  if (score >= 60) return { label: "At Risk", verdict: "Significant gaps exist", tone: "bad" };
  return { label: "Not Ready", verdict: "Requirements not ready for build", tone: "bad" };
}

/** Single-requirement rating. */
export function requirementBand(score: number): Band {
  if (score >= 90) return { label: "Excellent", verdict: "Build-ready", tone: "good" };
  if (score >= 80) return { label: "Good", verdict: "Minor polish", tone: "good" };
  if (score >= 70) return { label: "Fair", verdict: "Tighten before build", tone: "warn" };
  if (score >= 50) return { label: "Poor", verdict: "Rewrite recommended", tone: "bad" };
  return { label: "Critical", verdict: "Critical improvement required", tone: "bad" };
}

/** Category / maturity traffic light: 80+ green, 60-79 amber, below 60 red. */
export function categoryTone(score: number): Tone {
  if (score >= 80) return "good";
  if (score >= 60) return "warn";
  return "bad";
}

/** Confidence traffic light. */
export function confidenceTone(confidence: number): Tone {
  if (confidence >= 80) return "good";
  if (confidence >= 60) return "warn";
  return "bad";
}

export type Level = "Low" | "Medium" | "High";

export function severityCounts(review: Pick<HealthReview, "findings">): Record<Severity, number> {
  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of review.findings) counts[f.severity] += 1;
  return counts;
}

/** Executive ratings, derived in code from the score and the findings. */
export function executiveRatings(review: HealthReview): {
  projectRisk: Level;
  maturity: Level;
  buildReadiness: number;
  criticalDecisions: number;
} {
  const counts = severityCounts(review);
  const score = review.healthScore;
  const projectRisk: Level =
    counts.critical > 0 || review.buildBlockers.length > 0 || score < 60
      ? "High"
      : counts.high > 0 || score < 80
        ? "Medium"
        : "Low";
  const maturity: Level = score >= 80 ? "High" : score >= 60 ? "Medium" : "Low";
  return {
    projectRisk,
    maturity,
    buildReadiness: score,
    criticalDecisions: review.executive.decisionsRequired.length,
  };
}

// ---------- deterministic checks ----------

export const VAGUE_TERMS = [
  "fast",
  "faster",
  "quick",
  "quickly",
  "easy",
  "easily",
  "simple",
  "user-friendly",
  "user friendly",
  "efficient",
  "efficiently",
  "appropriate",
  "appropriately",
  "better",
  "intuitive",
  "seamless",
  "seamlessly",
  "flexible",
  "robust",
  "around",
  "approximately",
  "as needed",
  "etc",
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Vague words that make a requirement untestable, found without any model. */
export function findVagueTerms(text: string): string[] {
  const found: string[] = [];
  for (const term of VAGUE_TERMS) {
    const re = new RegExp(`(^|[^a-z-])${escapeRe(term)}(?![a-z-])`, "i");
    if (re.test(text)) found.push(term);
  }
  return found;
}

/**
 * Traceability measured from the real graph: share of functional requirements
 * with a story (60%) and share of stories with at least two criteria (40%).
 */
export function measureTraceability(doc: RequirementsDoc): CategoryScore {
  const functional = doc.requirements.filter((r) => r.kind === "functional");
  if (functional.length === 0) {
    return {
      score: 0,
      rationale: "No functional requirements, so nothing can be traced.",
      computed: true,
    };
  }
  const storied = new Set(doc.userStories.map((s) => s.derivedFrom));
  const covered = functional.filter((r) => storied.has(r.id)).length;

  const acCount = new Map<string, number>();
  for (const ac of doc.acceptanceCriteria) acCount.set(ac.storyId, (acCount.get(ac.storyId) ?? 0) + 1);
  const wellTested = doc.userStories.filter((s) => (acCount.get(s.id) ?? 0) >= 2).length;
  const storyShare = doc.userStories.length ? wellTested / doc.userStories.length : 0;

  const score = Math.round(100 * (0.6 * (covered / functional.length) + 0.4 * storyShare));
  const thin = doc.userStories.length - wellTested;
  const rationale =
    `${covered} of ${functional.length} functional requirements have a user story; ` +
    `${wellTested} of ${doc.userStories.length} stories have two or more acceptance criteria` +
    (thin > 0 ? ` (${thin} thin).` : ".");
  return { score, rationale, computed: true };
}

/** Changes whenever the reviewed content changes, so a stale review is visible. */
export function packageFingerprint(doc: RequirementsDoc): string {
  const parts = [
    ...doc.requirements.map((r) => `${r.id}|${r.kind}|${r.text}`),
    `s${doc.userStories.length}`,
    `a${doc.acceptanceCriteria.length}`,
  ];
  // djb2 - short, stable, no crypto needed
  let h = 5381;
  for (const ch of parts.join("\n")) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return (h >>> 0).toString(36);
}

export function weightedScore(categories: Record<CategoryKey, CategoryScore>): number {
  let total = 0;
  for (const key of CATEGORY_KEYS) total += categories[key].score * CATEGORY_WEIGHTS[key];
  return Math.round(total);
}

// ---------- normalisation of the model's output ----------

type Bag = Record<string, unknown>;

const bag = (v: unknown): Bag => (v && typeof v === "object" && !Array.isArray(v) ? (v as Bag) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown): string[] => arr(v).map(str).filter(Boolean);
// The review pass is not strict-schema (its schema is too large to compile), so
// numbers may arrive as strings like "85" or "85%".
const clamp = (v: unknown, max: number): number => {
  const parsed = typeof v === "string" ? parseFloat(v) : v;
  const n = typeof parsed === "number" && Number.isFinite(parsed) ? parsed : 0;
  return Math.max(0, Math.min(max, Math.round(n)));
};
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;

function criteriaScore(raw: unknown): { scores: Record<CriterionKey, number>; score: number } {
  const s = bag(raw);
  const scores = {} as Record<CriterionKey, number>;
  for (const k of CRITERION_KEYS) scores[k] = clamp(s[k], 10);
  const mean = CRITERION_KEYS.reduce((sum, k) => sum + scores[k], 0) / CRITERION_KEYS.length;
  return { scores, score: Math.round(mean * 10) };
}

export function normalizeReview(raw: unknown, doc: RequirementsDoc): HealthReview {
  const top = bag(raw);
  const cats = bag(top.categoryScores);

  const categoryScores = {} as Record<CategoryKey, CategoryScore>;
  for (const key of CATEGORY_KEYS) {
    const c = bag(cats[key]);
    categoryScores[key] = { score: clamp(c.score, 100), rationale: str(c.rationale), computed: false };
  }
  // Measured, not judged.
  categoryScores.traceability = measureTraceability(doc);

  const mat = bag(top.maturity);
  const maturity = {} as Record<MaturityKey, number>;
  for (const key of MATURITY_KEYS) maturity[key] = clamp(mat[key], 100);
  maturity.traceability = categoryScores.traceability.score;

  const textById = new Map(doc.requirements.map((r) => [r.id, r.text]));
  const knownIds = (v: unknown) => strs(v).filter((id) => textById.has(id));

  const seen = new Set<string>();
  const requirementReviews: RequirementReview[] = [];
  for (const item of arr(top.requirementReviews)) {
    const r = bag(item);
    const id = str(r.requirementId);
    const text = textById.get(id);
    if (text === undefined || seen.has(id)) continue; // unknown or duplicate id
    seen.add(id);
    const { scores, score } = criteriaScore(r.scores);
    const rewrite = str(r.professionalRewrite);
    requirementReviews.push({
      requirementId: id,
      reviewedText: text,
      scores,
      score,
      confidence: clamp(r.confidence, 100),
      confidenceReasons: strs(r.confidenceReasons),
      strengths: strs(r.strengths),
      weaknesses: strs(r.weaknesses),
      issues: arr(r.issues)
        .map(bag)
        .map((i) => ({ type: oneOf(i.type, ISSUE_TYPES, "ambiguity"), description: str(i.description) }))
        .filter((i) => i.description),
      vagueTerms: findVagueTerms(text),
      professionalRewrite: rewrite,
      rewriteScore: rewrite ? criteriaScore(r.rewriteScores).score : null,
    });
  }
  // Keep document order.
  const order = new Map(doc.requirements.map((r, i) => [r.id, i]));
  requirementReviews.sort((a, b) => order.get(a.requirementId)! - order.get(b.requirementId)!);

  const severityRank: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  const findings: Finding[] = arr(top.findings ?? top.gaps)
    .map(bag)
    .map((g) => ({
      area: oneOf(g.area, GAP_AREAS, "other"),
      severity: oneOf(g.severity, SEVERITIES, "medium"),
      description: str(g.description),
      suggestion: str(g.suggestion),
    }))
    .filter((g) => g.description)
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const packageIssues: PackageIssue[] = arr(top.packageIssues)
    .map(bag)
    .map((p) => ({
      type: oneOf(p.type, PACKAGE_ISSUE_TYPES, "ambiguity"),
      requirementIds: knownIds(p.requirementIds),
      description: str(p.description),
    }))
    .filter((p) => p.description);

  const buildBlockers: BuildBlocker[] = arr(top.buildBlockers)
    .map(bag)
    .map((b) => ({ blocker: str(b.blocker), impact: str(b.impact), requirementIds: knownIds(b.requirementIds) }))
    .filter((b) => b.blocker);

  const seniorBaQuestions: SeniorBaQuestion[] = arr(top.seniorBaQuestions)
    .map(bag)
    .map((q) => ({ question: str(q.question), askWho: str(q.askWho) }))
    .filter((q) => q.question);

  const exec = bag(top.executive);

  return {
    version: REVIEW_VERSION,
    reviewedAt: new Date().toISOString(),
    fingerprint: packageFingerprint(doc),
    healthScore: weightedScore(categoryScores),
    categoryScores,
    maturity,
    requirementReviews,
    findings,
    packageIssues,
    buildBlockers,
    seniorBaQuestions,
    seniorBaOpinion: str(top.seniorBaOpinion),
    strengths: strs(top.strengths),
    weaknesses: strs(top.weaknesses),
    recommendations: strs(top.recommendations),
    readiness: str(top.readiness),
    executive: {
      topRisks: strs(exec.topRisks),
      decisionsRequired: strs(exec.decisionsRequired),
      recommendedAction: str(exec.recommendedAction),
    },
  };
}

export function normalizeChallenges(raw: unknown, doc: RequirementsDoc): ChallengeSession {
  const ids = new Set(doc.requirements.map((r) => r.id));
  const coverageRank: Record<Coverage, number> = { "not-covered": 0, untestable: 1, "partially-covered": 2 };
  const challenges: Challenge[] = arr(bag(raw).challenges)
    .map(bag)
    .map((c) => ({
      perspective: oneOf(c.perspective, PERSPECTIVES, "senior-ba"),
      challenge: str(c.challenge),
      coverage: oneOf(c.coverage, COVERAGES, "not-covered"),
      explanation: str(c.explanation),
      requirementIds: strs(c.requirementIds).filter((id) => ids.has(id)),
      suggestedRequirement: str(c.suggestedRequirement),
    }))
    .filter((c) => c.challenge)
    .sort((a, b) => coverageRank[a.coverage] - coverageRank[b.coverage]);
  return {
    version: REVIEW_VERSION,
    challengedAt: new Date().toISOString(),
    fingerprint: packageFingerprint(doc),
    challenges,
  };
}

export function isReviewStale(doc: RequirementsDoc, review: { fingerprint: string }): boolean {
  return packageFingerprint(doc) !== review.fingerprint;
}

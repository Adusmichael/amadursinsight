// Server proxy used by `npm run dev` and Vercel. Holds the Anthropic key and
// mirrors deploy/generate.php, which serves the static (cPanel) build instead.
// The ".server.ts" extension keeps this route out of that build: see next.config.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import challengeSchema from "@/lib/challenge-schema.json";
import extractionSchema from "@/lib/extraction-schema.json";
import reviewSchema from "@/lib/review-schema.json";
import { createRateLimiter } from "@/lib/rate-limit";

export const maxDuration = 300;

const prompt = (file: string) => readFileSync(join(process.cwd(), "src/lib", file), "utf8");

const MODES = {
  extract: {
    schema: extractionSchema,
    system: prompt("system-prompt.txt"),
    tool: "record_requirements",
    description: "Record the structured requirements draft extracted from the meeting notes.",
    strict: true,
    effort: "low",
    maxTokens: 16000,
  },
  review: {
    schema: reviewSchema,
    system: prompt("review-prompt.txt"),
    tool: "record_review",
    description: "Record the senior BA review and Build Requirements Readiness Score for the package.",
    // Too large for strict-mode grammar compilation: sent as guidance only,
    // and the browser validates and clamps every field.
    strict: false,
    effort: "medium",
    maxTokens: 24000,
  },
  challenge: {
    schema: challengeSchema,
    system: prompt("challenge-prompt.txt"),
    tool: "record_challenges",
    description: "Record the challenges raised against the requirements package.",
    strict: true,
    effort: "medium",
    maxTokens: 24000,
  },
} as const;

type Mode = keyof typeof MODES;

/** Stay under maxDuration so the browser gets our message, not a platform error. */
const UPSTREAM_TIMEOUT_MS = 285_000;

// One full demo is three calls (generate, review, challenge). Counted per server
// instance, so this deters abuse; the Anthropic spend limit is the hard cap.
const limiter = createRateLimiter({ max: 30, windowMs: 60 * 60 * 1000 });

const fail = (status: number, error: string, headers?: HeadersInit) =>
  Response.json({ error }, { status, headers });

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Validate the request and build the user message. */
function buildUserContent(mode: Mode, body: Record<string, unknown>): { content: string } | { error: string } {
  if (mode !== "extract") {
    const pkg = text(body.package);
    if (pkg.length < 40) return { error: "There is no requirements package to review." };
    if (pkg.length > 40000) {
      return { error: "The requirements package is too large to review (40,000-character limit)." };
    }
    const lead =
      mode === "review"
        ? "Review the following requirements package and generate a Build Requirements Readiness Score."
        : "Challenge the following requirements package.";
    return { content: `${lead}\n\nRequirements package:\n\n${pkg}` };
  }
  const notes = text(body.notes);
  const backlog = text(body.backlog);
  if (notes.length < 40) return { error: "Add more detail to the notes before generating." };
  if (notes.length > 15000) return { error: "Notes exceed the 15,000-character limit." };
  if (backlog.length > 15000) return { error: "The backlog/tickets text exceeds the 15,000-character limit." };
  let content = `Meeting notes:\n\n${notes}`;
  if (backlog) {
    content += `\n\nExisting backlog / tickets (may conflict with the notes above or with each other):\n\n${backlog}`;
  }
  return { content };
}

type AnthropicReply = {
  stop_reason?: string;
  content?: { type: string; input?: unknown }[];
  error?: { message?: string };
};

export async function POST(request: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return fail(500, "Server is missing the Anthropic API key.");

  const parsed: unknown = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object") return fail(400, "Invalid request body.");
  const body = parsed as Record<string, unknown>;

  const mode: Mode = body.mode === "review" || body.mode === "challenge" ? body.mode : "extract";
  const input = buildUserContent(mode, body);
  if ("error" in input) return fail(400, input.error);

  // Vercel sets x-forwarded-for itself, so visitors cannot spoof it there.
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const retryAfter = limiter(visitor);
  if (retryAfter > 0) {
    return fail(
      429,
      `You have reached the demo limit. Try again in about ${Math.ceil(retryAfter / 60)} minutes.`,
      { "Retry-After": String(retryAfter) },
    );
  }

  const cfg = MODES[mode];
  const workspaceId = process.env.ANTHROPIC_WORKSPACE_ID?.trim();

  let status: number;
  let data: AnthropicReply | null;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        ...(workspaceId ? { "anthropic-workspace-id": workspaceId } : {}),
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-5",
        max_tokens: cfg.maxTokens,
        thinking: { type: "adaptive" },
        output_config: { effort: cfg.effort },
        system: cfg.system,
        tools: [{ name: cfg.tool, description: cfg.description, strict: cfg.strict, input_schema: cfg.schema }],
        tool_choice: { type: "tool", name: cfg.tool },
        messages: [{ role: "user", content: input.content }],
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    status = res.status;
    data = (await res.json().catch(() => null)) as AnthropicReply | null;
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return timedOut
      ? fail(504, "The AI took too long to answer. Try again, or use a shorter package.")
      : fail(502, "Could not reach the model API. Try again.");
  }

  if (status >= 400) {
    const detail = data?.error?.message;
    return fail(502, `The model API rejected the request${detail ? ` — ${detail}` : "."}`);
  }
  if (!data) return fail(502, "The model API returned an unreadable response.");
  if (data.stop_reason === "refusal") {
    return fail(422, "The model declined to process these notes. Try rewording them.");
  }
  if (data.stop_reason === "max_tokens") {
    return fail(502, "The AI's answer was cut off because it was too long. Try again with a shorter package.");
  }
  const toolUse = data.content?.find((block) => block.type === "tool_use");
  if (!toolUse?.input) return fail(502, "The model did not return a structured result. Try again.");

  return Response.json({ model: toolUse.input });
}

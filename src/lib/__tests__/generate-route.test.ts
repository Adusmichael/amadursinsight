import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/generate/route.server";
import { createRateLimiter } from "@/lib/rate-limit";

const PACKAGE = "FR-1 The system shall let a resident report a fault online.";
let visitor = 0;

const post = (body: unknown, ip = `10.0.0.${++visitor}`) =>
  POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );

const reply = (body: unknown, status = 200) => vi.fn(async () => Response.json(body, { status }));
const toolReply = (input: unknown) => reply({ stop_reason: "tool_use", content: [{ type: "tool_use", input }] });

beforeEach(() => vi.stubEnv("ANTHROPIC_API_KEY", "test-key"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("generate route", () => {
  it.each([
    ["review", false, "record_review"],
    ["challenge", true, "record_challenges"],
  ])("sends %s with strict=%s and returns the tool input", async (mode, strict, tool) => {
    const fetchMock = toolReply({ ok: 1 });
    vi.stubGlobal("fetch", fetchMock);
    const res = await post({ mode, package: PACKAGE });
    expect(await res.json()).toEqual({ model: { ok: 1 } });
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    const sent = JSON.parse(String(init.body));
    expect(sent.tools[0]).toMatchObject({ name: tool, strict });
    expect(sent.system.length).toBeGreaterThan(100);
  });

  it("rejects short input without calling the model", async () => {
    const fetchMock = toolReply({});
    vi.stubGlobal("fetch", fetchMock);
    expect((await post({ notes: "too short" })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a missing key, an upstream error and a cut-off answer", async () => {
    vi.stubGlobal("fetch", reply({ error: { message: "nope" } }, 400));
    const bad = await post({ mode: "review", package: PACKAGE });
    expect(bad.status).toBe(502);
    expect((await bad.json()).error).toContain("nope");

    vi.stubGlobal("fetch", reply({ stop_reason: "max_tokens", content: [{ type: "tool_use", input: {} }] }));
    expect((await post({ mode: "review", package: PACKAGE })).status).toBe(502);

    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect((await post({ mode: "review", package: PACKAGE })).status).toBe(500);
  });

  it("limits a visitor without affecting others", async () => {
    vi.stubGlobal("fetch", toolReply({ ok: 1 }));
    for (let i = 0; i < 30; i++) await post({ mode: "review", package: PACKAGE }, "9.9.9.9");
    const blocked = await post({ mode: "review", package: PACKAGE }, "9.9.9.9");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
    expect((await post({ mode: "review", package: PACKAGE }, "8.8.8.8")).status).toBe(200);
  });
});

describe("createRateLimiter", () => {
  it("reopens when the window ends", () => {
    const hit = createRateLimiter({ max: 1, windowMs: 1000 });
    expect(hit("a", 0)).toBe(0);
    expect(hit("a", 500)).toBe(1);
    expect(hit("a", 1000)).toBe(0);
  });
});

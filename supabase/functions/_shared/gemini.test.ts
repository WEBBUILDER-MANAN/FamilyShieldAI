// Run: deno test --allow-env supabase/functions/_shared/gemini.test.ts
import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { analyzeWithGemini, GeminiError } from "./gemini.ts";

Deno.env.set("GEMINI_API_KEY", "test-key");
const realFetch = globalThis.fetch;
function stub(status: number, body: unknown, capture?: (url: string, init: RequestInit) => void) {
  globalThis.fetch = ((url: string, init: RequestInit) => {
    capture?.(url, init);
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  }) as typeof fetch;
}
const reply = (obj: unknown) => ({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(obj) }] } }] });

Deno.test("sends key in header, JSON schema config, and parses result", async () => {
  let sent: { url: string; init: RequestInit } | null = null;
  stub(200, reply({
    risk_level: "high", risk_score: 91, confidence: "high", summary: "Digital arrest scam.",
    indicators: [{ label: "Impersonates CBI", category: "impersonation", evidence: "Inspector from CBI", severity: "high" }],
    explanation: "Claims to be CBI and demands money.", recommended_actions: ["Hang up", "Call 1930"], limitations: [],
  }), (url, init) => (sent = { url, init }));
  const r = await analyzeWithGemini("message", [{ text: "hello" }]);
  assertEquals(r.risk_level, "high");
  assert(!sent!.url.includes("test-key"), "API key must not be in URL");
  assertEquals((sent!.init.headers as Record<string, string>)["x-goog-api-key"], "test-key");
  const body = JSON.parse(sent!.init.body as string);
  assertEquals(body.generationConfig.responseMimeType, "application/json");
  assert(body.systemInstruction.parts[0].text.includes("digital arrest") || body.systemInstruction.parts[0].text.includes("Digital arrest"));
  globalThis.fetch = realFetch;
});

Deno.test("invalid model JSON -> error, never a result", async () => {
  stub(200, { candidates: [{ content: { parts: [{ text: "{not json" }] } }] });
  await assertRejects(() => analyzeWithGemini("message", [{ text: "x" }]), GeminiError);
  globalThis.fetch = realFetch;
});

Deno.test("rate limit surfaces as 429 GeminiError", async () => {
  stub(429, { error: "quota" });
  const e = await assertRejects(() => analyzeWithGemini("audio", [{ text: "x" }]), GeminiError);
  assertEquals((e as GeminiError).status, 429);
  globalThis.fetch = realFetch;
});

Deno.test("safety block -> 422", async () => {
  stub(200, { promptFeedback: { blockReason: "SAFETY" } });
  const e = await assertRejects(() => analyzeWithGemini("video", [{ text: "x" }]), GeminiError);
  assertEquals((e as GeminiError).status, 422);
  globalThis.fetch = realFetch;
});

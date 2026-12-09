// Family Safety Assistant: a short chat about scams and safety. Conversations are not stored on the server.
import { corsHeaders, errorResponse, json } from "../_shared/cors.ts";
import { getUserClient } from "../_shared/auth.ts";
import { chatWithGemini, GeminiError } from "../_shared/gemini.ts";
import { maskSecrets } from "../_shared/secrets.ts";
import { userLanguage } from "../_shared/userLanguage.ts";

const MAX_TURNS = 12;
const MAX_LEN = 2000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const auth = await getUserClient(req);
  if (!auth) return errorResponse("Please sign in again.", 401, "unauthorized");

  let body: { messages?: unknown; language?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid request body");
  }
  const list = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const history: { role: "user" | "assistant"; text: string }[] = [];
  const masked = new Set<string>();
  for (const m of list) {
    const role = m?.role === "assistant" ? "assistant" : m?.role === "user" ? "user" : null;
    const raw = typeof m?.text === "string" ? m.text.trim().slice(0, MAX_LEN) : "";
    if (!role || !raw) continue;
    // Secrets never reach the AI: mask OTPs, PINs, card and Aadhaar numbers first.
    const { text, found } = maskSecrets(raw);
    if (role === "user") found.forEach((f) => masked.add(f));
    history.push({ role, text });
  }
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") return errorResponse("Type a question to ask the assistant.");

  const { data: slot, error: slotError } = await auth.client.rpc("claim_ai_slot", { p_kind: "assistant" });
  if (slotError) console.error("claim_ai_slot failed", slotError.message);
  if (slot !== true) return errorResponse("You have sent many questions in a short time. Please wait a minute and try again.", 429, "rate_limited");

  try {
    const { reply, suggested_tools } = await chatWithGemini(history, await userLanguage(auth.client, auth.user.id, body.language));
    return json({ reply, suggested_tools, masked: [...masked] });
  } catch (e) {
    if (e instanceof GeminiError) return json({ error: { code: "ai_error", message: e.message } }, e.status);
    console.error(e);
    return errorResponse("Something went wrong. Please try again.", 500, "internal");
  }
});

// Translation and speech-to-text for FamilyShield's 15 languages. Nothing is stored.
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { corsHeaders, errorResponse, json } from "../_shared/cors.ts";
import { getUserClient } from "../_shared/auth.ts";
import { GeminiError, transcribeAudio, translateText } from "../_shared/gemini.ts";
import { maskSecrets } from "../_shared/secrets.ts";
import { userLanguage } from "../_shared/userLanguage.ts";

const MAX_TEXT = 6000;
const MAX_AUDIO = 4 * 1024 * 1024; // about two minutes of compressed speech
const AUDIO_MIME: Record<string, string> = {
  "audio/webm": "audio/ogg", "audio/ogg": "audio/ogg", "audio/mp4": "audio/aac", "audio/aac": "audio/aac",
  "audio/mpeg": "audio/mp3", "audio/wav": "audio/wav", "audio/x-wav": "audio/wav", "audio/3gpp": "audio/aac",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const auth = await getUserClient(req);
  if (!auth) return errorResponse("Please sign in again.", 401, "unauthorized");

  const type = req.headers.get("content-type") ?? "";
  try {
    if (type.startsWith("multipart/form-data")) {
      // Speech-to-text: a short recording made in the app.
      const form = await req.formData();
      const audio = form.get("audio");
      if (!(audio instanceof File) || audio.size === 0) return errorResponse("No recording was received.");
      if (audio.size > MAX_AUDIO) return errorResponse("Recordings can be up to about two minutes.", 413, "too_large");
      const mime = (audio.type || "audio/webm").split(";")[0].toLowerCase();
      if (!AUDIO_MIME[mime]) return errorResponse("This recording format is not supported.", 415, "unsupported_format");
      const lang = await userLanguage(auth.client, auth.user.id, form.get("language"));
      if (!(await slot(auth.client))) return limited();
      const data = encodeBase64(new Uint8Array(await audio.arrayBuffer()));
      const out = await transcribeAudio(data, AUDIO_MIME[mime], lang);
      return json(out);
    }

    let body: { action?: unknown; text?: unknown; language?: unknown };
    try {
      body = await req.json();
    } catch {
      return errorResponse("Invalid request body");
    }
    if (body.action !== "translate") return errorResponse("Unknown action.");
    const raw = typeof body.text === "string" ? body.text.trim() : "";
    if (!raw) return errorResponse("Nothing to translate.");
    if (raw.length > MAX_TEXT) return errorResponse(`Please translate at most ${MAX_TEXT} characters at a time.`);
    const lang = await userLanguage(auth.client, auth.user.id, body.language);
    if (!(await slot(auth.client))) return limited();
    // OTPs, PINs, card and Aadhaar numbers never reach the AI.
    const { text, found } = maskSecrets(raw);
    const out = await translateText(text, lang);
    return json({ ...out, language: lang, masked: found });
  } catch (e) {
    if (e instanceof GeminiError) return json({ error: { code: "ai_error", message: e.message } }, e.status);
    console.error(e);
    return errorResponse("Something went wrong. Please try again.", 500, "internal");
  }
});

// deno-lint-ignore no-explicit-any
async function slot(client: any): Promise<boolean> {
  const { data, error } = await client.rpc("claim_ai_slot", { p_kind: "language" });
  if (error) console.error("claim_ai_slot failed", error.message);
  return data === true;
}

function limited() {
  return errorResponse("You have used translation and voice input a lot in a short time. Please wait a minute.", 429, "rate_limited");
}

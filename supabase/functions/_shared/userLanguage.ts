import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { isLang, type LangCode } from "./languages.ts";

/** The language for AI output: what the app sent, else the user's saved preference, else English. */
export async function userLanguage(client: SupabaseClient, userId: string, requested: unknown): Promise<LangCode> {
  if (isLang(requested)) return requested;
  const { data } = await client.from("profiles").select("preferred_language").eq("id", userId).maybeSingle();
  return isLang(data?.preferred_language) ? data.preferred_language : "en";
}

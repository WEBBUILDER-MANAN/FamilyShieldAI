import { supabase, supabaseConfigured } from "../lib/supabase";
import { createSupabaseBackend } from "./supabaseBackend";
import type { Backend } from "./backend";

/** FamilyShield runs only with the configured Supabase family and alert service. */
if (!supabaseConfigured || !supabase) {
  throw new Error("FamilyShield cloud configuration is missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
}

export const backend: Backend = createSupabaseBackend(supabase);
export { BackendError } from "./backend";
export type { Backend, MediaKind, AnalysisStage } from "./backend";

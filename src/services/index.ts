import { supabase, supabaseConfigured } from "../lib/supabase";
import { createDemoBackend } from "./demoBackend";
import { createSupabaseBackend } from "./supabaseBackend";
import type { Backend } from "./backend";

/**
 * Supabase when configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY), otherwise the labelled on-device demo.
 * Setting VITE_FORCE_DEMO=true forces demo mode (e.g. an offline stage demo).
 */
const forceDemo = import.meta.env.VITE_FORCE_DEMO === "true";

export const backend: Backend = supabaseConfigured && !forceDemo ? createSupabaseBackend(supabase!) : createDemoBackend();
export { BackendError } from "./backend";
export type { Backend, MediaKind, AnalysisStage } from "./backend";

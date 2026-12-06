/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_FORCE_DEMO?: string;
}

/** True when the Android build includes android/app/google-services.json (Firebase push). Set in vite.config.ts. */
declare const __PUSH_CONFIGURED__: boolean;

# FamilyShield AI — Technical Plan

_Your family. Your trust. Your digital shield._

## 0. Inspection findings

| Item | Status |
|---|---|
| GitHub repository | **Not present in the build session.** Project was created fresh in `FamilyShieldAI/`. |
| Stitch export | Contains **only** `familyshield_ai_design_system.md` (copied to `docs/DESIGN.md`). The `components/*.html` sticker sheets and any screen mockups it references were **not in the zip**. Screens were built from the token spec. |
| Supabase project | **Missing**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (client) and a linked project for migrations/functions. |
| Gemini | **Missing**: `GEMINI_API_KEY` (set as a Supabase Edge Function secret — never in the app). |
| Brand assets | **Missing**: final logo / app icon artwork. A vector shield mark was drawn in code (`src/components/Logo.tsx`) and used for launcher icons. |
| Push notifications | Implemented (FCM HTTP v1 via `send-push`). Needs the user's Firebase `google-services.json` + `FCM_SERVICE_ACCOUNT` secret to deliver. |
| Release signing | Keystore not supplied → debug APK only. |

## 1. Technical architecture

```
 ┌──────────────────────── Android (Capacitor WebView) ───────────────────────┐
 │ React 19 + TS + Vite + Tailwind v4 + Lucide                                │
 │  pages/  ──►  hooks/ (useAsync, useAuth)  ──►  services/backend.ts (interface)
 │                                               ├─ supabaseBackend.ts (live) │
 │                                               └─ demoBackend.ts (local,    │
 │                                                  clearly-labelled demo)    │
 │  Capacitor plugins: App(back), StatusBar, Keyboard, SplashScreen,           │
 │                     Filesystem + Share (report export only)                 │
 └──────────────┬──────────────────────────────────────────────────────────────┘
                │ HTTPS (anon key + user JWT; RLS enforced)
 ┌──────────────▼──────────── Supabase ───────────────────────────────────────┐
 │ Auth (email/password, reset)   Postgres + RLS + SECURITY DEFINER RPCs      │
 │ Storage: private `scan-media` bucket, per-user folder, 20 MB, mime allowlist│
 │ Realtime: alerts + circuit_breaker_requests                                 │
 │ Edge Functions: analyze-message, analyze-media, delete-account, send-push  │
 └──────────────┬──────────────────────────────────────────────────────────────┘
                │ server-side only, x-goog-api-key from function secret
          Google Gemini (generateContent, JSON responseSchema)
```

Key decisions
* **Backend interface**: every screen talks to `Backend`, never to Supabase directly. This keeps the UI reusable for a future website / Windows (Electron or Tauri) shell and gives a resilient **Demo mode** for a live stage demo if Wi-Fi fails. Demo mode is announced with a persistent banner, stores data only on the device and **never fabricates AI results** — AI screens say AI is unavailable; ScamGuard offers an explicitly-labelled "offline pattern check (not AI)".
* **All privileged writes go through RPCs** (`create_family_group`, `create_family_invitation`, `accept_family_invitation`, `create_circuit_breaker_request`, `decide_circuit_breaker_request`, …) so RLS can stay strict (no direct inserts into membership, alerts for other users, or approvals).
* **Push notifications**: `alerts` AFTER INSERT trigger → `pg_net` → `send-push` (shared secret from Vault) → FCM. Tokens live in `push_devices` (RLS: own rows; registration via `register_push_device` RPC). Content hidden on the lock screen; two channels (urgent / routine).
* **Media is transient**: uploaded to the user's private folder, analysed, then deleted by the function unless the user opts in to keep it.

## 2. Folder structure

```
FamilyShieldAI/
├── android/                     Capacitor Android project (generated, committed)
├── docs/ARCHITECTURE.md, DESIGN.md, DEMO_SCRIPT.md
├── public/                      favicon
├── src/
│   ├── components/ui/           Button, Card, Input, Badge, Toggle, Sheet, RiskMeter…
│   ├── components/layout/       AppShell, BottomNav, PageHeader, DemoBanner
│   ├── components/              Logo, ConsentSheet, AnalysisResultView, …
│   ├── content/                 offline Safety Intelligence articles
│   ├── hooks/                   useAsync, useAuth, useNativeShell
│   ├── lib/                     supabase client, formatting, file validation, report export, pattern check
│   ├── pages/{onboarding,auth,dashboard,scamguard,voiceshield,deepfake,family,
│   │         circuit-breaker,alerts,history,intelligence,settings}/
│   ├── services/                backend.ts, supabaseBackend.ts, demoBackend.ts
│   ├── styles/index.css         Tailwind theme = DESIGN.md tokens
│   └── types/                   domain types
├── supabase/
│   ├── migrations/              schema + RLS + RPCs + storage policies
│   └── functions/               _shared/, analyze-message, analyze-media, delete-account
├── capacitor.config.ts
└── README.md
```

## 3. Screen plan

| Route | Screen | Data |
|---|---|---|
| `/` | Splash (logo, tagline, shield pulse) → routes by onboarding/session | local |
| `/welcome` | 4-step onboarding: intro, digital-arrest explainer, family protection, permissions & privacy | local |
| `/auth/login`, `/auth/signup`, `/auth/forgot`, `/auth/reset` | Auth | Supabase Auth |
| `/home` | Greeting, protection status, family overview, quick actions, recent alerts, recent scans | profile, family, alerts, scans |
| `/scamguard` | Paste → analyse → result (risk ring, indicators, explanation, actions, limitations) + history | `analyze-message` |
| `/voiceshield` | Consent → pick audio → preview → analyse → transcript, statements, manipulation indicators, confidence | Storage + `analyze-media` |
| `/deepfake` | Consent → pick video → preview → staged progress → visual/audio inconsistencies, uncertainty | Storage + `analyze-media` |
| `/family` | Create family, members, invite (email + one-time code), join with code, trusted contacts, emergency alert | RPCs |
| `/circuit`, `/circuit/new`, `/circuit/:id` | Simulated high-risk payment request → pending → approver decides → timeline | RPCs |
| `/alerts`, `/alerts/:id` | Alert centre, read/unread, detail | alerts (+ Realtime) |
| `/learn`, `/learn/:slug` | Safety Intelligence Centre (offline) | bundled content |
| `/history`, `/history/:id` | Scans + export report (Share sheet / download) | scans |
| `/settings` | Profile, family prefs, privacy (excerpt storage, delete scans), notifications, password, delete account, logout | profile, prefs |

## 4. Database schema
See `supabase/migrations/20261206000001_init.sql`. Tables: `profiles`, `user_preferences`, `family_groups`, `family_members`, `family_invitations` (added — required for secure invitations), `trusted_contacts`, `scan_history`, `alerts`, `circuit_breaker_requests`, `approval_history`. All UUID PKs, `created_at`/`updated_at` triggers, FKs with cascades, indexes on every foreign key / list query, RLS enabled on every table.

**Invitation security**: the owner calls `create_family_invitation(email, …)`; the server generates a random 8-character code, stores only its SHA-256 hash, and returns the plaintext once. To join, `accept_family_invitation(code)` requires (a) a matching unexpired, unused hash **and** (b) the caller's verified auth email equal to the invited email. Knowing someone's email or user ID grants nothing.

## 5. Gemini integration
* Functions call `models/{GEMINI_MODEL}:generateContent` (default `gemini-3.5-flash`) with `responseMimeType: application/json` and a `responseSchema`; temperature 0.2.
* System instructions encode the AI rules: explain every warning with quoted evidence, emotional tone alone is not evidence, never assert a voice is cloned or video is a deepfake without observable evidence, use `uncertain` when evidence is insufficient.
* Server-side `normalizeResult()` validates the JSON, clamps scores, reconciles level vs. score, caps `high` when confidence is low and there are no indicators, and always appends standard limitations. If Gemini fails or returns invalid JSON, the function returns an error — **no fallback result is invented**.
* Audio/video: ≤ 20 MB, mime allowlist (`audio/mpeg, mp4, aac, wav, ogg, webm, flac`, `video/mp4, webm, quicktime, 3gpp`) checked on device, by Storage bucket config, and again in the function. Sent inline (base64).

## 6. Android packaging
Capacitor 9, `appId: in.familyshield.app`, minSdk 26 / target 37. Permissions: `INTERNET`, and `POST_NOTIFICATIONS` requested only on opt-in (file picker needs no runtime permission; no microphone, contacts, SMS, call log or accessibility access). Plugins: App (hardware back), StatusBar (light style on `#FAF9F6`), Keyboard (resize body), SplashScreen, Filesystem + Share (report export). Build: `npm run build && npx cap sync android && cd android && ./gradlew assembleDebug`.

## 7. Milestones
1. ✅ Architecture, design system, navigation, splash, onboarding, auth
2. ✅ Dashboard and all primary screens with loading / empty / error states
3. ✅ Supabase schema, RLS, RPCs, storage policies
4. ✅ ScamGuard AI (`analyze-message`)
5. ✅ Consent-based VoiceShield & Deepfake (`analyze-media`)
6. ✅ Family Network (invites, contacts, emergency alert)
7. ✅ Family Circuit Breaker simulator
8. ✅ Alerts (Realtime), history, report export
9. ✅ Capacitor Android project + debug APK
10. ✅ Live Supabase + Gemini deployed and tested end to end
11. ✅ Push notifications (server deployed; needs Firebase project to deliver)
12. ⏳ Release signing; Hindi localisation

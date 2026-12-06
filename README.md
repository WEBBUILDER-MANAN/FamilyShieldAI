# FamilyShield AI

**Your family. Your trust. Your digital shield.**

An Android app (React + Capacitor) that helps Indian families recognise digital-arrest scams, suspicious messages, voice impersonation and possible deepfake media — and brings a trusted family member in before money moves.

Built for the INNOTECH 2026 *AI for Good* competition. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full technical plan and [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) for a judge-ready walkthrough.

| Feature | What it does |
|---|---|
| **ScamGuard AI** | Paste an SMS/WhatsApp/email → Gemini returns risk level, score, evidenced indicators, explanation, actions and limitations |
| **VoiceShield** | Consent → pick an audio file → transcript, scam tactics, observable audio artefacts (never claims "cloned" without evidence) |
| **Deepfake Detector** | Consent → pick a video → visual / audio-visual inconsistencies with honest uncertainty |
| **Family Network** | Family circle, secure one-time-code invitations, trusted contacts, one-tap emergency alert |
| **Family Circuit Breaker** | *Simulated* high-risk payment → approver alerted → approve/reject → audited timeline. No bank connection. |
| **Alert Centre** | Realtime scam, family, emergency and approval alerts; read/unread |
| **Safety Intelligence** | Offline guides: digital arrest, impersonation tactics, voice clones, reporting (1930, cybercrime.gov.in, Chakshu) |
| **History & Reports** | Every scan with full explanation; export HTML reports via the Android share sheet |

## Quick start

Requires **Node 24+** (Capacitor CLI 9).

```bash
npm install
npm run dev          # http://localhost:5173 — runs in Demo mode until Supabase is configured
npm test             # unit tests (AI-rule normaliser, file validation, pattern check)
```

### Demo mode vs. live mode
Without Supabase credentials the app runs in **Demo mode**, announced by a banner on every screen. Data stays on the device, simulated family members are labelled "(demo)", and **AI analysis is disabled — it is never faked**. ScamGuard falls back to a clearly-labelled *offline keyword check (not AI)*. Set `VITE_FORCE_DEMO=true` to force demo mode for an offline stage demo.

## Connect Supabase + Gemini (live mode)

1. Create a Supabase project. In **Auth → Providers → Email** keep *Confirm email* **on** (family invitations rely on verified emails).
2. Add redirect URLs in **Auth → URL Configuration**: `in.familyshield.app://auth/reset` and your web origin `/auth/reset`.
3. Apply the schema and deploy functions:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_REF
   npx supabase db push
   npx supabase secrets set GEMINI_API_KEY=your-key   # optional: GEMINI_MODEL=gemini-3.5-flash
   npx supabase functions deploy analyze-message analyze-media delete-account send-push
   ```
4. `cp .env.example .env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the anon key is public by design; RLS protects data).

The Gemini key exists **only** as an Edge Function secret. The app never sees it.

## Web version on Netlify

`netlify.toml` holds the build (`npm run build` → `dist`, Node 24), the single-page-app route fallback and security
headers (CSP limited to this site and `*.supabase.co`, no framing, camera/microphone blocked).

1. Netlify → **Add new project → Import an existing project → GitHub** → choose this repository. Build settings are read
   from `netlify.toml`.
2. **Environment variables**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the same public values as `.env`).
   Never add `GEMINI_API_KEY` or any service-role key to Netlify.
3. Deploy, then in Supabase **Auth → URL Configuration** set *Site URL* to the Netlify address and add
   `https://YOUR-SITE.netlify.app/**` to *Redirect URLs* (email confirmation and password reset links).

The web version has every feature except push notifications, which are Android-only.

## Push notifications (alerts while the app is closed)

Alerts reach phones through Firebase Cloud Messaging:
`alerts` insert → trigger `alerts_push` (pg_net, async, never blocks the insert) → Edge Function `send-push`
(checks a shared secret, loads the alert and the recipient's `push_devices` with the service role) → FCM HTTP v1.
Pushes follow the same notification preferences as the Alert Centre, are hidden on a locked screen
(`visibility: PRIVATE`), and dead tokens are removed automatically. Signing out removes the phone's token.

1. **Firebase**: create a project at console.firebase.google.com → *Add app → Android*, package name
   `in.familyshield.app` → download `google-services.json` into `android/app/` (it is bundled in the APK, not a secret).
   The build detects the file and turns push support on; without it the app hides the feature instead of crashing.
2. **Service account**: Firebase *Project settings → Service accounts → Generate new private key*. Store the whole JSON
   as the Edge Function secret `FCM_SERVICE_ACCOUNT` (dashboard *Edge Functions → Secrets*). Never commit it.
3. **Webhook secret** (once per project): generate a random value, then
   ```bash
   npx supabase secrets set PUSH_WEBHOOK_SECRET=<value>
   ```
   ```sql
   select vault.create_secret('https://YOUR_REF.supabase.co/functions/v1/send-push', 'push_function_url');
   select vault.create_secret('<value>', 'push_webhook_secret');
   ```
   Until both Vault secrets exist the trigger does nothing.
4. In the app: **Home → Turn on** (or *Settings → Notifications when app is closed*). Android 13+ then asks for permission.

## Build the Android app

Requires Android SDK (platform 37) and JDK 21.

```bash
npm run android:apk          # → android/app/build/outputs/apk/debug/app-debug.apk
npm run android:open         # open in Android Studio
```
Permissions requested: **`INTERNET`**, plus **`POST_NOTIFICATIONS`** (Android 13+), which is asked only when the user taps *Turn on* for notifications. No microphone, contacts, SMS, call-log, storage or accessibility access; the system file picker grants access to just the chosen file. App backups are disabled so session tokens never leave the device.

## Security model (summary)
* RLS on every table; all cross-user writes (membership, alerts to others, approvals) go through `SECURITY DEFINER` RPCs with explicit checks.
* Invitations: server-generated 8-character code, only its SHA-256 hash is stored and the column is unreadable by clients; accepting requires the code **and** a matching verified login email; single use; 7-day expiry.
* Media: private `scan-media` bucket, per-user folder policy, 20 MB and MIME allowlist enforced on device, in the bucket and in the function; deleted after analysis unless the user opts in.
* Verified by `supabase/tests/rls_test.sql` (38 adversarial checks, including push-device isolation — run against any Postgres with `00_supabase_stub.sql`).

## Tests
| Suite | Command |
|---|---|
| Front-end unit tests | `npm test` |
| Gemini + FCM helpers (stubbed fetch) | `npm run test:functions` (needs Deno) |
| Database RLS / RPC security | `psql -f supabase/tests/00_supabase_stub.sql -f supabase/migrations/*.sql -f supabase/tests/rls_test.sql` on an empty database |

## Honest limitations
AI output can be wrong; deepfake and voice-clone detection cannot be guaranteed and the app says so on every result. The Circuit Breaker is a demonstration simulator and does not connect to, pause or block any bank or UPI transaction. Push notifications need a Firebase project (see above); without it alerts arrive in-app in real time only. Delivery timing on some phones depends on the manufacturer's battery optimisation.

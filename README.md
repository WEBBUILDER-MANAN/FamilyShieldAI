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
   npx supabase functions deploy analyze-message analyze-media delete-account
   ```
4. `cp .env.example .env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the anon key is public by design; RLS protects data).

The Gemini key exists **only** as an Edge Function secret. The app never sees it.

## Build the Android app

Requires Android SDK (platform 37) and JDK 21.

```bash
npm run android:apk          # → android/app/build/outputs/apk/debug/app-debug.apk
npm run android:open         # open in Android Studio
```
Permissions requested: **`INTERNET` only**. No microphone, contacts, SMS, call-log, storage or accessibility access; the system file picker grants access to just the chosen file. App backups are disabled so session tokens never leave the device.

## Security model (summary)
* RLS on every table; all cross-user writes (membership, alerts to others, approvals) go through `SECURITY DEFINER` RPCs with explicit checks.
* Invitations: server-generated 8-character code, only its SHA-256 hash is stored and the column is unreadable by clients; accepting requires the code **and** a matching verified login email; single use; 7-day expiry.
* Media: private `scan-media` bucket, per-user folder policy, 20 MB and MIME allowlist enforced on device, in the bucket and in the function; deleted after analysis unless the user opts in.
* Verified by `supabase/tests/rls_test.sql` (28 adversarial checks — run against any Postgres with `00_supabase_stub.sql`).

## Tests
| Suite | Command |
|---|---|
| Front-end unit tests | `npm test` |
| Gemini wrapper (stubbed fetch) | `npm run test:functions` (needs Deno) |
| Database RLS / RPC security | `psql -f supabase/tests/00_supabase_stub.sql -f supabase/migrations/*.sql -f supabase/tests/rls_test.sql` on an empty database |

## Honest limitations
AI output can be wrong; deepfake and voice-clone detection cannot be guaranteed and the app says so on every result. The Circuit Breaker is a demonstration simulator and does not connect to, pause or block any bank or UPI transaction. Push notifications (FCM) are not yet configured — alerts arrive in-app in real time.

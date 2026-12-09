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
   npx supabase functions deploy analyze-message analyze-media analyze-live check-link assistant language-tools delete-account send-push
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
Permissions requested: **`INTERNET`**, plus **`POST_NOTIFICATIONS`** (Android 13+), which is asked only when the user taps *Turn on* for notifications. Call Shield uses the system **Caller ID & spam app** role (Android 10+), which the user grants in a system dialog and can revoke in Settings → Apps → Default apps; it is not a runtime permission and gives the number of an incoming call from someone not in your contacts, never its audio. No microphone, contacts, SMS, call-log, storage or accessibility access; the system file picker grants access to just the chosen file. App backups are disabled so session tokens never leave the device.

## Call Shield (Android) — live caller warnings
Android does not let apps listen to phone calls, so Call Shield works on the **number**, while the phone is still ringing:
* **Reported numbers.** Anyone can report a scam number (*Call Shield → Report a number*). A number is flagged on your phone if **your family** reported it, or if **3 or more different people** did. The phone downloads only SHA-256 hashes of those numbers and matches incoming calls **on the device**; the numbers calling you are never sent anywhere.
* **International calls.** Many digital-arrest calls come from abroad while claiming to be Indian police. Calls from outside +91 get a warning (can be turned off).
* Flagged calls show a high-priority notification and are listed in Call Shield, where you can report them in one tap. Optionally, calls from numbers your family reported can be silenced (off by default; the call still comes through).
* Turn it on in the app: **Call Shield → Turn on**, then choose FamilyShield in the *Caller ID & spam* dialog. Contacts are never screened (Android's rule).

## Meeting Shield (PC / web) — live Google Meet, Zoom, Webex checks
On desktop Chrome or Edge, **Meeting Shield** watches a meeting you choose to share:
1. Open the meeting in a browser tab (or the desktop app), then *Meeting Shield → Start*. Pick the meeting tab and tick **Share tab audio** (on Windows you can also share the whole screen with system audio).
2. Every 20 seconds the last part of the meeting (audio + picture) goes to the `analyze-live` Edge Function, which asks Gemini for scam tactics and visual deepfake signs and updates one live risk score for the whole meeting.
3. A small always-on-top window (Picture-in-Picture) shows the risk while you stay in the meeting, and a desktop notification fires if it turns high. One tap sends a warning to your family.
4. *Stop & save* stores the summary in History. Segments are analysed in memory and never stored; the transcript is kept only if *Store excerpts* is on.

Limits: needs desktop Chrome/Edge (Safari/Firefox can't share tab audio); a Mac desktop meeting app shares video only, so open the meeting in the browser there. Usage is rate-limited (6 checks a minute, 600 a day per user) and sessions stop after 90 minutes. Only use it on meetings you are part of, and tell other participants where that is required.

## Safety toolkit
| Tool | Where | How it works |
|---|---|---|
| **Photo Check** (`/photo`) | App + web | *Photo*: signs of AI generation, face swap or editing in a profile picture or "officer" photo. *Screenshot*: edited payment proof, scam chats, fake job offers. *Document*: forged warrants, notices and offer letters (PDF or photo). Gemini via `analyze-media`; results are a likelihood with observable signs, and low-confidence image findings can never be "High". |
| **Link, QR & UPI Check** (`/qr`) | App + web | Camera QR scan (decoded on the device with jsQR), QR from a picture, or paste a link, UPI ID, `upi://pay` request, phone number or e-mail. Fixed rules (`supabase/functions/_shared/linkRules.ts`: look-alike brands, risky TLDs, shorteners, APK links, "refund"/police UPI IDs, preset amounts, collect requests, toll-free vs personal numbers), plus domain age from public RDAP, community reports and a Gemini explanation in `check-link`. Strong rule findings can't be overruled by the AI. Works offline and in demo mode with rules only. A payment QR can be sent straight to **Family Payment Verification**. |
| **Report a UPI ID or website** | App + web | Like scam numbers: stored per reporter; others only see how many different people reported it (`scam_lookup`), your family sees that the family reported it. |
| **Safety Assistant** (`/assistant`) | App + web | Short chat in English/Hindi via the `assistant` function. OTPs, PINs, card and Aadhaar numbers are masked **before** the text reaches the AI (`_shared/secrets.ts`); conversations are not stored on the server. Rate-limited in SQL (`claim_ai_slot`: 10/min, 200/day). |
| **App Safety** (`/apps`) | Android | Native `AppSafety` plugin lists apps with a launcher icon, accessibility services and device admins via `<queries>` (no `QUERY_ALL_PACKAGES`). On-device rules (`src/lib/appRisk.ts`) flag remote-control apps (AnyDesk, TeamViewer QuickSupport, RustDesk…), sideloaded apps, SMS readers, enabled accessibility/admin/notification access, hidden icons and bait names. **APK check** reads a file's package and permissions with `getPackageArchiveInfo` without installing it. Nothing is uploaded. |
| **Share to FamilyShield** | Android | Share text from any app → ScamGuard (or Link Check for a bare link); share a screenshot → Photo Check; share a PDF → Document check. |
| **Message sources** | App + web | ScamGuard asks where a message came from (SMS, WhatsApp, e-mail, job offer, social media) and tunes the check (phishing, fake job fees, investment groups). Links inside a message can be checked in one tap. |
| **Customer-care number check** | App + web | *Call Shield → Check a number* runs Link Check on a phone number (toll-free vs personal mobile, international, community reports). |
| **Family safety score** | Home | A transparent 0–100 guide built from visible items (family set up, emergency contact, alerts on, Call Shield on, apps checked, unhandled high-risk items), each with a link to fix it. |

**What is not possible, and why:** apps can't read other apps' SMS or WhatsApp messages or listen to calls on Android or iPhone without invasive permissions Google Play restricts, so FamilyShield uses *Share* and number-based Call Shield instead. Deepfake and AI-image results are probabilities, never proof.

## Languages (15) and voice

Hindi, English, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Kashmiri and Konkani.

* **One-tap switching:** the glass globe button on Home or *Settings → Language*. The choice is saved on the device and in `profiles.preferred_language`, so it follows the user to other devices. Urdu and Kashmiri switch the whole layout to right-to-left.
* **Launch languages:** English and Hindi have every UI string translated. The other 13 are marked **Beta**: core screens are translated and anything missing falls back to English (`src/i18n/locales/*.ts`; `src/i18n/i18n.test.ts` checks keys and placeholders).
* **AI in your language:** every AI function takes `language` (or uses the profile). Summaries, explanations and actions are written in that language; quoted evidence stays in the original. Messages, voice notes and screenshots in another language also get a translation (*In your language* card). This covers scam detection, voice analysis, photo, deepfake and QR reports, and the assistant.
* **SMS translation:** *Translate* on ScamGuard, alerts and safety guides calls `language-tools` (`{action:"translate"}`). OTPs, PINs, card and Aadhaar numbers are masked before the AI sees the text.
* **Speech-to-text:** the mic on ScamGuard and the Assistant records only while it shows *Listening*. It sends the audio once to `language-tools` (multipart `audio`), writes it down in the speaker's own script, and stores nothing. A question asked by voice gets its answer read aloud.
* **Text-to-speech:** *Listen* on results, translations, assistant replies, alerts and guides. On Android it uses the phone's own TTS engine (`SpeechPlugin.java`: no network, no permission), and in browsers it uses `speechSynthesis`. If the phone has no voice for the language, the app says so instead of reading in the wrong accent.
* **Limits:** `language-tools` shares the AI rate limit (20/min, 400/day per user, migration `20261210000007`). Android asks for the microphone only when the mic is first tapped.

## Security model (summary)
* RLS on every table; all cross-user writes (membership, alerts to others, approvals) go through `SECURITY DEFINER` RPCs with explicit checks.
* Invitations: server-generated 8-character code, only its SHA-256 hash is stored and the column is unreadable by clients; accepting requires the code **and** a matching verified login email; single use; 7-day expiry.
* Media: private `scan-media` bucket, per-user folder policy, 20 MB and MIME allowlist enforced on device, in the bucket and in the function; deleted after analysis unless the user opts in.
* Verified by `supabase/tests/rls_test.sql` (60 adversarial checks, including UPI/website report privacy and AI rate limits, including push-device isolation, scam-number report privacy and live-analysis rate limits — run against any Postgres with `00_supabase_stub.sql`).

## Tests
| Suite | Command |
|---|---|
| Front-end unit tests | `npm test` |
| Gemini + FCM helpers (stubbed fetch) | `npm run test:functions` (needs Deno) |
| Database RLS / RPC security | `psql -f supabase/tests/00_supabase_stub.sql -f supabase/migrations/*.sql -f supabase/tests/rls_test.sql` on an empty database |

## Honest limitations
AI output can be wrong; deepfake and voice-clone detection cannot be guaranteed and the app says so on every result. The Circuit Breaker is a demonstration simulator and does not connect to, pause or block any bank or UPI transaction. Push notifications need a Firebase project (see above); without it alerts arrive in-app in real time only. Delivery timing on some phones depends on the manufacturer's battery optimisation. Call Shield only knows numbers that people have reported and cannot identify a new scam number on its first call; scammers also spoof numbers. Meeting Shield adds 15–30 seconds of delay and can miss a scam or flag an honest meeting. Link Check cannot open the website or see a UPI account; a clean result is not proof of safety, and domain age is only available where the registry publishes RDAP. App Safety is not antivirus and sees only launcher apps, accessibility services and device admins. Translations for the 13 Beta languages were not reviewed by native speakers, and some detailed screens are still in English. Reading aloud depends on the voices installed on the phone (Kashmiri, Konkani and sometimes Odia or Assamese often have none). Speech-to-text and translation need the online service.

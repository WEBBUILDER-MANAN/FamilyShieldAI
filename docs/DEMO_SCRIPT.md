# INNOTECH 2026 — 5-minute demo script

Use two phones (or phone + browser) signed in as **Anita** (parent, requester) and **Priya** (daughter, approver), both in live mode.

1. **Splash → onboarding (30s).** Point out slide 2: "There is no digital arrest in Indian law." Slide 4: the app asks only for Internet.
2. **ScamGuard AI (60s).** Tap *Digital arrest* example → *Scan Message*. Show: High risk ring, each indicator quotes evidence, "Why we reached this result", "What to do now", limitations. Then the *Genuine* example → Low risk — we don't cry wolf.
3. **Alert my family (15s).** On the high-risk result tap *Alert my family* → Priya's phone shows the alert in real time.
4. **Circuit Breaker (90s).** Anita: *New approval request* ₹1,85,000 to "Officer Sharma", tick "told not to tell my family" → classic-scam warning → *Request approval*. Priya's phone: dashboard banner *Approval needed* → open → note "Don't pay, calling you" → *Reject*. Anita's timeline updates live. Stress: simulator, no bank connection.
5. **VoiceShield (45s).** Consent sheet (what happens to the file) → upload a sample voice note → transcript + tactics + "AI cannot prove a voice is cloned".
6. **Family security (30s).** Invite shows a one-time code bound to an email. "Knowing someone's email or user ID grants nothing" — backed by 28 automated RLS tests.
7. **Offline (15s).** Airplane mode → Learn tab still works; ScamGuard offers an offline keyword check labelled *not AI*.

**Backup plan:** if the venue network fails, build with `VITE_FORCE_DEMO=true` — every non-AI flow works on-device and the banner tells judges it's demo mode.

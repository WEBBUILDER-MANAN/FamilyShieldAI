# Codebase audit (initial, based on structure and schema)
**Stack:** React 19, TypeScript, Vite, React Router 7, Tailwind 4, Capacitor 9, Supabase (migrations, RLS, Edge Functions), FCM push (`send-push`, `push_devices`).

**Already present:** auth pages, families and invitations, alerts, ScamGuard, CallShield, number/entity reports, MeetingShield (live analysis, not scheduling), history, settings, `demoBackend` and `supabaseBackend`.

**Missing:** meeting scheduling and reminders, safety check-ins, Payment Guardian UI and AI risk, notification category preferences, phone safety family alerts.

**Circuit Breaker still referenced in:** routes, `pages/circuit-breaker`, services, types, Dashboard, Family, Alerts, Settings, Onboarding, LinkCheck, landing, FCM helper, migrations 1-3.

**Not yet reviewed:** security of Edge Functions, Gemini integration, Android native code, Netlify config.

## Migration plan
1. Payment Guardian database (added: `20261211000008_payment_guardian.sql`).
2. Payment Guardian screens and services; then remove Circuit Breaker UI (keep its tables and data).
3. Notification preferences, meetings, reminders, check-ins.
4. Phone alerts, Android, web push, docs.

Keep existing names (`family_groups`, `group_id`, `alerts`) rather than duplicating tables.

# Push notification testing

## Android

1. Place a valid `android/app/google-services.json` and rebuild with notification support enabled.
2. In Android Studio or a connected device, open FamilyShield and sign in.
3. Open **Profile & settings → Notification settings** and allow notifications.
4. Verify all categories in Android settings: `fs_urgent` for emergencies and approvals, `fs_alerts` for family updates.
5. Put the app in the background and trigger a test alert from the Supabase Edge Function or database-backed alert flow.
6. Confirm tap navigation: alert notifications open `/alerts/:id` when `alert_id` is present.
7. Test foreground delivery, background delivery, denied permission, opt-out, sign-out and token re-registration.

## Web

1. Open FamilyShield on HTTPS or `localhost` in a notification-capable Chromium browser.
2. Open **Profile & settings → Notification settings**.
3. Choose **Allow notifications**, accept the browser prompt, and send the test notification.
4. Confirm the test appears in the browser/system notification centre.
5. Test blocked permission and reset the site permission in browser settings if the prompt cannot appear again.

Browser notification permission alone does not provide cloud push delivery. Closed-app web push requires a configured web-push or FCM web service worker and VAPID/application keys. FamilyShield Android currently provides the background delivery implementation.

## Automated checks

- Front end: `npm test`
- FCM helper tests: `npm run test:functions`
- Android unit tests: `cd android && ./gradlew test`
- Supabase push/RLS tests: follow `README.md`

For a smoke test, verify high-risk alerts arrive on the `fs_urgent` Android channel and family updates arrive on `fs_alerts`; category switches must match `notify_scam_alerts`, `notify_family_alerts` and `notify_circuit_breaker` in `user_preferences`.

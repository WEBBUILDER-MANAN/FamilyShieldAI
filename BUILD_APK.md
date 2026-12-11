# Build the debug APK
**On GitHub:** push this folder as the repository root. In Settings → Secrets and variables → Actions add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and, for push, `GOOGLE_SERVICES_JSON` (the file's contents). Open Actions → Android debug APK → Run workflow, then download the artifact.
Without the Supabase secrets the app runs in demo mode.

**Locally** (Android Studio and JDK 21):
    npm ci && npm run build && npx cap sync android
    cd android && ./gradlew assembleDebug
APK: `android/app/build/outputs/apk/debug/app-debug.apk`

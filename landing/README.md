# FamilyShield AI landing page

A separate static website (HTML + CSS + images, **no JavaScript**) that introduces FamilyShield AI and links to the
web app (`https://familyshieldai.netlify.app`) and the Android APK.

* `src/Landing.tsx`: the page, written in React and rendered to plain HTML at build time. It reuses the app's logo
  and design tokens (`src/styles/index.css`).
* `public/screens/`: real screenshots of the app (example scam message and demo family).
* `_headers`: Netlify security headers (strict CSP: nothing but this site's own CSS, fonts and images).

## Build and publish

```bash
npm run landing:build      # → landing/dist (copies FamilyShieldAI-live.apk or the latest debug APK into download/)
```

Zip the **contents** of `landing/dist` (so `index.html` is at the top of the zip) and drop the zip on Netlify:
*Sites → Add new site → Deploy manually*. To update, drop a new zip on the same site's *Deploys* page.

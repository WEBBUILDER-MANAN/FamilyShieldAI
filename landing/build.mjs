// Builds the landing page into landing/dist: a static site (HTML + CSS + images + APK). A small optional
// script adds the liquid-glass refraction; everything works without it.
//   node landing/build.mjs            (run from the repository root, Node 24)
// Then zip landing/dist and drop it on Netlify (Sites → Add new site → Deploy manually).
import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const tmp = join(here, ".build");
const dist = join(here, "dist");
rmSync(tmp, { recursive: true, force: true });
rmSync(dist, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

// 1) Render the React page to static HTML.
await build({
  configFile: false, root: here, logLevel: "warn", plugins: [react()],
  build: { ssr: join(here, "src/render.tsx"), outDir: join(tmp, "ssr"), emptyOutDir: true },
});
const { render } = await import(pathToFileURL(join(tmp, "ssr/render.js")).href);
writeFileSync(join(tmp, "index.html"), readFileSync(join(here, "template.html"), "utf8").replace("<!--app-->", render()));
writeFileSync(join(tmp, "glass.ts"), `import ${JSON.stringify(join(here, "src/glass.ts").replaceAll("\\", "/"))};\n`);

// 2) Tailwind CSS from the app's design tokens, scanning only that HTML.
const appCss = readFileSync(join(root, "src/styles/index.css"), "utf8").replace(/^@import "tailwindcss";\s*/m, "");
writeFileSync(join(tmp, "style.css"), readFileSync(join(here, "src/style.css"), "utf8") + "\n" + appCss);
await build({
  configFile: false, root: tmp, base: "./", logLevel: "warn", plugins: [tailwindcss()],
  publicDir: join(here, "public"),
  resolve: { alias: { "@fontsource-variable": join(root, "node_modules/@fontsource-variable"), "@fontsource": join(root, "node_modules/@fontsource") } },
  build: { outDir: dist, emptyOutDir: true, assetsInlineLimit: 0, cssCodeSplit: false },
});

// 3) Netlify headers, favicon and the Android APK.
cpSync(join(here, "_headers"), join(dist, "_headers"));
cpSync(join(root, "public/favicon.svg"), join(dist, "favicon.svg"));
const apk = [join(root, "FamilyShieldAI-live.apk"), join(root, "android/app/build/outputs/apk/debug/app-debug.apk")].find(existsSync);
if (apk) {
  mkdirSync(join(dist, "download"), { recursive: true });
  cpSync(apk, join(dist, "download/FamilyShieldAI.apk"));
  console.log("APK included from", apk);
} else console.warn("No APK found: run `npm run android:apk` first, or the download button will 404.");
rmSync(tmp, { recursive: true, force: true });
console.log("Landing page built in", dist);

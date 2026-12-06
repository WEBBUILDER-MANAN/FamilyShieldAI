import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { existsSync } from "node:fs";

// Push notifications need Firebase config in the Android project; without it the app must not register.
const pushConfigured = existsSync("android/app/google-services.json");

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __PUSH_CONFIGURED__: JSON.stringify(pushConfigured) },
  build: { target: "es2020", chunkSizeWarningLimit: 900 },
  test: { include: ["src/**/*.test.ts"] },
} as never);

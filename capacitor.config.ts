import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "in.familyshield.app",
  appName: "FamilyShield AI",
  webDir: "dist",
  android: {
    backgroundColor: "#FAF9F6",
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 3000,
      launchAutoHide: false,
      backgroundColor: "#FAF9F6",
      androidScaleType: "CENTER_INSIDE",
      showSpinner: false,
    },
    StatusBar: { style: "LIGHT", backgroundColor: "#FAF9F6", overlaysWebView: false },
    Keyboard: { resize: "body", resizeOnFullScreen: true },
  },
};

export default config;

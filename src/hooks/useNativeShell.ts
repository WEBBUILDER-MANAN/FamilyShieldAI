import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { supabase } from "../lib/supabase";

const ROOT_ROUTES = new Set(["/home", "/welcome", "/auth/login", "/"]);

/** Android integration: status bar, hardware back button, splash hide, password-reset deep links. */
export function useNativeShell() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void (async () => {
      const { StatusBar, Style } = await import("@capacitor/status-bar");
      const { SplashScreen } = await import("@capacitor/splash-screen");
      await StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
      await StatusBar.setBackgroundColor({ color: "#FAF9F6" }).catch(() => undefined);
      await SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => undefined);
    })();
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let remove: (() => void) | undefined;
    void (async () => {
      const { App } = await import("@capacitor/app");
      const back = await App.addListener("backButton", () => {
        // Close an open sheet first
        const sheet = document.querySelector<HTMLElement>("[data-sheet-close]");
        if (sheet) return sheet.click();
        if (ROOT_ROUTES.has(location.pathname)) void App.exitApp();
        else navigate(-1);
      });
      const url = await App.addListener("appUrlOpen", async ({ url }) => {
        // Call Shield warning tapped: in.familyshield.app://calls/flagged
        if (url.startsWith("in.familyshield.app://calls")) {
          navigate("/calls");
          return;
        }
        // in.familyshield.app://auth/reset#access_token=...&refresh_token=...&type=recovery
        const hash = url.split("#")[1];
        if (!hash || !supabase) return;
        const p = new URLSearchParams(hash);
        const access_token = p.get("access_token");
        const refresh_token = p.get("refresh_token");
        if (access_token && refresh_token) {
          await supabase.auth.setSession({ access_token, refresh_token });
          if (p.get("type") === "recovery") navigate("/auth/reset", { replace: true });
        }
      });
      remove = () => {
        void back.remove();
        void url.remove();
      };
    })();
    return () => remove?.();
  }, [location.pathname, navigate]);
}

import { getLanguage, hasSavedLanguage, setLanguage } from "../i18n";
import { isLang } from "../../supabase/functions/_shared/languages";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { backend } from "../services";
import type { Preferences, Profile, SessionUser } from "../types";

interface AuthCtx {
  ready: boolean;
  user: SessionUser | null;
  profile: Profile | null;
  prefs: Preferences | null;
  recovery: boolean;
  refresh: () => Promise<void>;
  setProfile: (p: Profile) => void;
  setPrefs: (p: Preferences) => void;
  clearRecovery: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [recovery, setRecovery] = useState(false);

  const loadUserData = useCallback(async (u: SessionUser | null) => {
    setUser(u);
    if (!u) {
      setProfile(null);
      setPrefs(null);
      return;
    }
    try {
      const [p, pr] = await Promise.all([backend.profile.get(), backend.preferences.get()]);
      setProfile(p);
      setPrefs(pr);
      // A language chosen on another device follows the user here, unless this device has its own choice.
      if (!hasSavedLanguage() && isLang(p.preferred_language) && p.preferred_language !== getLanguage()) void setLanguage(p.preferred_language);
    } catch {
      // Profile row is created by a DB trigger; transient failures are retried by screens via refresh().
    }
  }, []);

  useEffect(() => {
    let alive = true;
    backend.auth.getUser().then(async (u) => {
      await loadUserData(u);
      if (alive) setReady(true);
    });
    const off = backend.auth.onChange((u, event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "TOKEN_REFRESHED") return;
      void loadUserData(u);
    });
    return () => {
      alive = false;
      off();
    };
  }, [loadUserData]);

  useEffect(() => {
    document.documentElement.classList.toggle("large-text", Boolean(prefs?.large_text));
  }, [prefs?.large_text]);

  const value = useMemo<AuthCtx>(() => ({
    ready, user, profile, prefs, recovery,
    refresh: () => loadUserData(user),
    setProfile, setPrefs,
    clearRecovery: () => setRecovery(false),
  }), [ready, user, profile, prefs, recovery, loadUserData]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}

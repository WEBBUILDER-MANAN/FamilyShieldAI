import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { backend } from "../services";
import { PUSH_TOKEN_KEY } from "../services/backend";

/**
 * Push notifications (Firebase Cloud Messaging) so alerts arrive while FamilyShield is closed.
 * Available only in the Android app, connected to the FamilyShield cloud, and built with
 * android/app/google-services.json (without it Firebase is not initialised and registering would crash).
 */
declare const __PUSH_CONFIGURED__: boolean;
const OPT_OUT_KEY = "fs.push.optout";

export type PushUnavailable = "web" | "not_configured";
export interface PushState {
  unavailable: PushUnavailable | null;
  permission: "granted" | "denied" | "prompt" | "unknown";
  enabled: boolean;
  busy: boolean;
  error: string | null;
}

const unavailable: PushUnavailable | null = !Capacitor.isNativePlatform() ? "web"
  : !__PUSH_CONFIGURED__ ? "not_configured" : null;

let state: PushState = { unavailable, permission: "unknown", enabled: false, busy: false, error: null };
const subs = new Set<() => void>();
const set = (patch: Partial<PushState>) => { state = { ...state, ...patch }; subs.forEach((s) => s()); };

export function usePush(): PushState {
  return useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => state);
}

export function normalizeNotificationPermission(permission: NotificationPermission | "default" | "granted" | "denied"): PushState["permission"] {
  return permission === "granted" || permission === "denied" ? permission : "prompt";
}

export async function enableBrowserNotifications(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  const permission = await Notification.requestPermission();
  set({ permission: normalizeNotificationPermission(permission), enabled: permission === "granted", busy: false });
  return permission === "granted";
}

export function showBrowserTestNotification(): boolean {
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  new Notification("FamilyShield test notification", {
    body: "Notifications are enabled for this browser.",
    tag: "familyshield-test",
  });
  return true;
}

const plugin = async () => (await import("@capacitor/push-notifications")).PushNotifications;
const optedOut = () => localStorage.getItem(OPT_OUT_KEY) === "1";

let listening = false;
let navigateTo: (path: string) => void = () => undefined;
let onForeground: () => void = () => undefined;

async function setUpOnce() {
  if (listening) return;
  listening = true;
  const P = await plugin();
  // Channels: users can tune each one in Android settings.
  await P.createChannel({ id: "fs_urgent", name: "Emergencies & approvals", description: "Family emergencies, payment approvals and high-risk scam warnings", importance: 5, visibility: 0, vibration: true, lights: true, lightColor: "#BA1A1A" }).catch(() => undefined);
  await P.createChannel({ id: "fs_alerts", name: "Family alerts", description: "Other updates from your family", importance: 3, visibility: 0 }).catch(() => undefined);
  await P.addListener("registration", async ({ value }) => {
    try {
      await backend.push.register(value);
      localStorage.setItem(PUSH_TOKEN_KEY, value);
      set({ enabled: true, busy: false, error: null });
    } catch (e) {
      set({ enabled: false, busy: false, error: e instanceof Error ? e.message : "Could not turn on notifications." });
    }
  });
  await P.addListener("registrationError", () => set({ enabled: false, busy: false, error: "This phone could not register for notifications. Check that Google Play services is up to date." }));
  await P.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const id = notification.data?.alert_id;
    navigateTo(typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? `/alerts/${id}` : "/alerts");
  });
  await P.addListener("pushNotificationReceived", () => onForeground());
}

/** Called when the signed-in app shell mounts. Re-registers silently if the user already allowed it. */
export async function initPush(opts: { navigate: (path: string) => void; onForeground: () => void }) {
  navigateTo = opts.navigate;
  onForeground = opts.onForeground;
  if (state.unavailable === "web") {
    if (typeof Notification !== "undefined") {
      set({ permission: normalizeNotificationPermission(Notification.permission), enabled: Notification.permission === "granted" });
    }
    return;
  }
  if (state.unavailable) return;
  await setUpOnce();
  const P = await plugin();
  const { receive } = await P.checkPermissions();
  const permission = receive === "granted" ? "granted" : receive === "denied" ? "denied" : "prompt";
  set({ permission });
  if (permission === "granted" && !optedOut()) {
    set({ busy: true });
    await P.register().catch(() => set({ busy: false }));
  }
}

/** Asks Android for permission (Android 13+) and registers this phone. */
export async function enablePush(): Promise<boolean> {
  if (state.unavailable) return false;
  await setUpOnce();
  const P = await plugin();
  set({ busy: true, error: null });
  let { receive } = await P.checkPermissions();
  if (receive !== "granted" && receive !== "denied") receive = (await P.requestPermissions()).receive;
  if (receive !== "granted") {
    set({ permission: "denied", busy: false, enabled: false });
    return false;
  }
  localStorage.removeItem(OPT_OUT_KEY);
  set({ permission: "granted" });
  await P.register(); // result arrives via the "registration" listener
  return true;
}

/** Stops notifications for this phone: removes the token from the server and from Firebase. */
export async function disablePush() {
  if (state.unavailable) return;
  set({ busy: true, error: null });
  localStorage.setItem(OPT_OUT_KEY, "1");
  const token = localStorage.getItem(PUSH_TOKEN_KEY);
  try {
    if (token) await backend.push.unregister(token);
    localStorage.removeItem(PUSH_TOKEN_KEY);
    await (await plugin()).unregister().catch(() => undefined);
    set({ enabled: false, busy: false });
  } catch (e) {
    set({ busy: false, error: e instanceof Error ? e.message : "Could not turn off notifications." });
  }
}

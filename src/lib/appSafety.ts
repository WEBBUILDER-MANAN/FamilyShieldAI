import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import type { AppFacts, ApkFacts } from "./appRisk";
import { putShared } from "./shareInbox";

interface AppSafetyPlugin {
  scanApps(): Promise<{ apps: AppFacts[]; sdk: number }>;
  openAppSettings(o: { packageName: string }): Promise<void>;
  openAccessibilitySettings(): Promise<void>;
  pickApk(): Promise<ApkFacts>;
}

type SharedItem = { kind: "text"; text: string } | { kind: "file"; path: string; mimeType: string; name: string };
interface ShareReceiverPlugin {
  takePending(): Promise<{ item: SharedItem | null }>;
  addListener(event: "shared", cb: (item: SharedItem) => void): Promise<PluginListenerHandle>;
}

export const AppSafety = registerPlugin<AppSafetyPlugin>("AppSafety");
const ShareReceiver = registerPlugin<ShareReceiverPlugin>("ShareReceiver");
export const appSafetyAvailable = Capacitor.getPlatform() === "android";

const LAST_SCAN = "fs.apps.lastScan";
export function saveLastScan(s: { at: number; score: number; high: number; medium: number; total: number }) {
  localStorage.setItem(LAST_SCAN, JSON.stringify(s));
}
export function lastScan(): { at: number; score: number; high: number; medium: number; total: number } | null {
  try { return JSON.parse(localStorage.getItem(LAST_SCAN) ?? "null"); } catch { return null; }
}

/**
 * Wires the Android "Share to FamilyShield" menu: text opens ScamGuard (or Link & QR Check for a bare link),
 * images open Photo Check as a screenshot, PDFs as a document.
 */
export function initShareReceiver(navigate: (to: string) => void) {
  if (!appSafetyAvailable) return () => undefined;
  const route = async (item: SharedItem | null) => {
    if (!item) return;
    if (item.kind === "text") {
      const t = item.text.trim();
      putShared({ kind: "text", text: t });
      const bare = /^(https?:\/\/\S+|www\.\S+|[\w.-]+@[a-z][\w.-]+|upi:\/\/\S+)$/i.test(t);
      navigate(bare ? "/qr" : "/scamguard");
      return;
    }
    try {
      const res = await fetch(Capacitor.convertFileSrc(item.path));
      const blob = await res.blob();
      putShared({ kind: "file", file: new File([blob], item.name || "shared", { type: item.mimeType }) });
      navigate(item.mimeType === "application/pdf" ? "/photo?mode=document" : "/photo?mode=screenshot");
    } catch {
      /* unreadable share: ignore */
    }
  };
  let handle: PluginListenerHandle | null = null;
  void ShareReceiver.addListener("shared", (item) => {
    void ShareReceiver.takePending();
    void route(item);
  }).then((h) => { handle = h; });
  void ShareReceiver.takePending().then((r) => route(r.item)).catch(() => undefined);
  return () => { void handle?.remove(); };
}

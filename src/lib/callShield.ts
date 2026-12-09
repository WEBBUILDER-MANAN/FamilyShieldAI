import { Capacitor, registerPlugin } from "@capacitor/core";
import { backend } from "../services";

/** Native Call Shield (android/.../callshield). Android 10+ only, in the Android app only. */
export interface CallShieldStatus {
  supported: boolean;
  enabled: boolean;
  notificationsEnabled: boolean;
  listSize: number;
  listUpdatedAt: number;
  warnInternational: boolean;
  silenceFamilyReported: boolean;
}
export interface FlaggedCall { number: string; verdict: "family_reported" | "reported" | "international"; reports: number; category: string; at: number }

interface CallShieldPlugin {
  getStatus(): Promise<CallShieldStatus>;
  requestEnable(): Promise<CallShieldStatus>;
  openSettings(): Promise<void>;
  setList(o: { lines: string; updatedAt: number }): Promise<CallShieldStatus>;
  setOptions(o: { warnInternational?: boolean; silenceFamilyReported?: boolean }): Promise<CallShieldStatus>;
  getFlaggedCalls(): Promise<{ calls: FlaggedCall[] }>;
  clearFlaggedCalls(): Promise<void>;
}

export const CallShield = registerPlugin<CallShieldPlugin>("CallShield");
export const callShieldAvailable = Capacitor.getPlatform() === "android" && backend.mode === "supabase";

/** Downloads the hashes of reported numbers and hands them to the phone. Incoming numbers never leave the phone. */
export async function syncScamNumbers(): Promise<CallShieldStatus | null> {
  if (!callShieldAvailable) return null;
  const list = await backend.calls.numberList();
  const lines = list.map((r) => `${r.number_hash},${r.reports},${r.family_reported ? 1 : 0},${r.category}`).join("\n");
  return CallShield.setList({ lines, updatedAt: Date.now() });
}

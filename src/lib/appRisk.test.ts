import { describe, expect, it } from "vitest";
import { assessApk, assessApp, phoneScore, sideloaded } from "./appRisk";

const base = { system: false, permissions: [], hasLauncherIcon: true, installer: "com.android.vending" };

describe("App Safety rules", () => {
  it("a normal Play Store app is low risk", () => {
    const v = assessApp({ ...base, packageName: "com.example.notes", label: "Notes", permissions: ["CAMERA"] });
    expect(v.level).toBe("low");
    expect(v.findings).toEqual([]);
  });
  it("AnyDesk is flagged as remote access", () => {
    const v = assessApp({ ...base, packageName: "com.anydesk.anydeskandroid", label: "AnyDesk" });
    expect(v.level).toBe("high");
    expect(v.findings[0].id).toBe("remote_access");
  });
  it("a sideloaded 'KYC' app reading SMS with accessibility on is high", () => {
    const v = assessApp({ ...base, installer: "com.google.android.packageinstaller", packageName: "com.kyc.update", label: "SBI KYC Update",
      permissions: ["READ_SMS", "RECEIVE_SMS"], accessibilityEnabled: true, hasLauncherIcon: false });
    expect(v.level).toBe("high");
    expect(v.findings.map((x) => x.id)).toEqual(expect.arrayContaining(["sideloaded", "reads_sms", "accessibility_on", "hidden", "bait_name"]));
  });
  it("system apps and the default SMS app are not flagged for SMS", () => {
    expect(assessApp({ ...base, packageName: "com.google.android.apps.messaging", label: "Messages", permissions: ["READ_SMS"] }).findings).toEqual([]);
    expect(sideloaded({ ...base, packageName: "x", label: "x", system: true, installer: null })).toBe(false);
  });
  it("APK files always carry a warning and SMS access raises it", () => {
    const apk = { ...base, packageName: "com.rto.challan", label: "RTO e-Challan", sha256: "ab", size: 1, alreadyInstalled: false, permissions: ["RECEIVE_SMS"] };
    const v = assessApk(apk);
    expect(v.level).toBe("high");
    expect(assessApk({ ...apk, label: "Calculator", packageName: "com.calc", permissions: [] }).level).toBe("medium");
  });
  it("phone score drops with risky apps", () => {
    const hi = assessApp({ ...base, packageName: "com.anydesk.anydeskandroid", label: "AnyDesk" });
    const lo = assessApp({ ...base, packageName: "a", label: "A" });
    expect(phoneScore([lo, lo])).toBe(100);
    expect(phoneScore([hi, lo])).toBe(75);
  });
});

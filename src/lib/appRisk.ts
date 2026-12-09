// On-device rules for App Safety. Pure TypeScript (unit-tested). They point out apps that scammers commonly
// use or abuse; they are warning signs, not antivirus verdicts, and a clean result does not prove a phone is safe.
import { scoreFindings, type Finding } from "../../supabase/functions/_shared/linkRules";

export interface AppFacts {
  packageName: string;
  label: string;
  versionName?: string | null;
  system: boolean;
  firstInstallTime?: number;
  installer?: string | null;
  permissions: string[];
  accessibilityEnabled?: boolean;
  notificationAccess?: boolean;
  deviceAdmin?: boolean;
  hasLauncherIcon?: boolean;
}

export interface ApkFacts extends AppFacts {
  sha256: string;
  size: number;
  alreadyInstalled: boolean;
}

export interface AppVerdict {
  app: AppFacts;
  findings: Finding[];
  score: number;
  level: "low" | "medium" | "high";
}

/** Screen-sharing / remote-control apps scammers ask victims to install ("for KYC", "for refund"). */
export const REMOTE_ACCESS: Record<string, string> = {
  "com.anydesk.anydeskandroid": "AnyDesk",
  "com.teamviewer.quicksupport.market": "TeamViewer QuickSupport",
  "com.teamviewer.teamviewer.market.mobile": "TeamViewer",
  "com.teamviewer.host.market": "TeamViewer Host",
  "com.rustdesk.rustdesk": "RustDesk",
  "com.carriez.flutter_hbb": "RustDesk",
  "com.sand.airdroid": "AirDroid",
  "com.sand.airdroidbiz": "AirDroid Business",
  "com.sand.airmirror": "AirMirror",
  "com.splashtop.remote.pad.v2": "Splashtop",
  "com.splashtop.streamer.addon.knox": "Splashtop Streamer",
  "com.zoho.assist.agent": "Zoho Assist",
  "com.realvnc.vncserver": "VNC Server",
  "com.apowersoft.mirror": "ApowerMirror",
};

const STORES = new Set([
  "com.android.vending", "com.sec.android.app.samsungapps", "com.huawei.appmarket", "com.xiaomi.market",
  "com.xiaomi.mipicks", "com.oppo.market", "com.heytap.market", "com.vivo.appstore", "com.amazon.venezia",
  "com.miui.packageinstaller.market", "com.oneplus.market", "com.google.android.feedback",
]);

/** Well-known apps that legitimately read SMS or use accessibility; they still appear, just with less alarm. */
const KNOWN_SMS = new Set([
  "com.google.android.apps.messaging", "com.samsung.android.messaging", "com.truecaller", "com.android.mms",
  "com.miui.smsextra", "com.whatsapp", "com.whatsapp.w4b",
]);

const SMS_PERMS = ["READ_SMS", "RECEIVE_SMS", "SEND_SMS"];
const BAIT = /\b(kyc|rewards?|reward points|e-?challan|rto|pm ?kisan|aadhaa?r|pan ?card|electricity|bill ?update|refund|customs|courier|parcel|cbi|police|loan|credit ?card|bank|sbi|hdfc|icici|axis|yono|income ?tax|lic|whatsapp ?gold|apk)\b/i;

const f = (id: string, severity: Finding["severity"], label: string, detail: string): Finding => ({ id, severity, label, detail });

export function sideloaded(app: AppFacts): boolean {
  return !app.system && !STORES.has(app.installer ?? "");
}

export function assessApp(app: AppFacts, now = Date.now()): AppVerdict {
  const findings: Finding[] = [];
  const perms = new Set(app.permissions);
  const fromOutside = sideloaded(app);
  const readsSms = SMS_PERMS.some((p) => perms.has(p)) && !KNOWN_SMS.has(app.packageName);

  if (REMOTE_ACCESS[app.packageName]) {
    findings.push(f("remote_access", "high", "Screen-sharing / remote-control app",
      `${REMOTE_ACCESS[app.packageName]} lets someone else see and control this phone. Scammers pretending to be bank or police officers often ask people to install it. Keep it only if you installed it yourself for a reason you trust.`));
  }
  if (app.accessibilityEnabled && !app.system) {
    findings.push(f("accessibility_on", fromOutside ? "high" : "medium", "Has Accessibility access",
      "Accessibility access lets an app read the screen and tap buttons for you. Banking malware uses it to steal OTPs and approve payments."));
  }
  if (app.deviceAdmin && !app.system) {
    findings.push(f("device_admin", fromOutside ? "high" : "medium", "Is a device administrator",
      "Device admin apps can lock the phone or block their own removal. Only work-profile or anti-theft apps need this."));
  }
  if (app.notificationAccess && !app.system && fromOutside) {
    findings.push(f("notification_access", "high", "Can read all your notifications",
      "An app from outside an app store that reads notifications can see OTPs and bank alerts."));
  }
  if (fromOutside && !REMOTE_ACCESS[app.packageName]) {
    findings.push(f("sideloaded", readsSms ? "high" : "medium", "Installed from outside an app store",
      app.installer
        ? `It was installed by ${app.installer}, not an app store. Apps sent on WhatsApp, SMS or websites ("KYC update", "rewards", "e-challan") are the most common way phones are taken over.`
        : "Android has no record of an app store installing it. Apps sent on WhatsApp, SMS or websites are the most common way phones are taken over."));
  }
  if (readsSms) {
    findings.push(f("reads_sms", fromOutside ? "high" : "medium", "Can read your SMS",
      "This app can read text messages, including bank OTPs. Most apps never need this."));
  }
  if (!app.hasLauncherIcon && !app.system && (app.accessibilityEnabled || app.deviceAdmin || readsSms)) {
    findings.push(f("hidden", "high", "Has no icon on the home screen",
      "It has powerful access but no icon, which is how malware hides from its owner."));
  }
  if (perms.has("SYSTEM_ALERT_WINDOW") && fromOutside) {
    findings.push(f("overlay", "medium", "Can draw over other apps",
      "Combined with being installed from outside a store, this can be used to show fake login screens over banking apps."));
  }
  if (fromOutside && BAIT.test(app.label)) {
    findings.push(f("bait_name", "high", "Name looks like a bank, KYC or government app",
      `"${app.label}" sounds official, but it did not come from an app store. Banks and government departments publish apps only on the Play Store.`));
  }
  if (findings.length && app.firstInstallTime && now - app.firstInstallTime < 7 * 86_400_000) {
    findings.push(f("recent", "low", "Installed in the last 7 days", "If someone on a call asked you to install it, remove it now."));
  }
  const { score, level } = scoreFindings(findings);
  return { app, findings, score, level };
}

export function assessApk(apk: ApkFacts): AppVerdict {
  const findings: Finding[] = [
    f("apk_file", "medium", "App sent as a file",
      "Banks, government departments and courier companies never send apps as files on WhatsApp or SMS. Install apps only from the Play Store."),
  ];
  const perms = new Set(apk.permissions);
  if (SMS_PERMS.some((p) => perms.has(p))) {
    findings.push(f("apk_sms", "high", "Wants to read your SMS", "It asks to read or receive text messages, which is how OTP-stealing apps work."));
  }
  if (perms.has("declares_accessibility_service")) {
    findings.push(f("apk_accessibility", "high", "Wants Accessibility control", "It contains an accessibility service that could read your screen and tap for you."));
  }
  if (perms.has("declares_notification_listener")) {
    findings.push(f("apk_notifications", "high", "Wants to read notifications", "It can ask to read every notification, including OTPs."));
  }
  if (perms.has("REQUEST_INSTALL_PACKAGES")) findings.push(f("apk_installer", "medium", "Can install more apps", "It can download and install other apps."));
  if (perms.has("SYSTEM_ALERT_WINDOW")) findings.push(f("apk_overlay", "medium", "Can draw over other apps", "Used to show fake login screens on top of banking apps."));
  if (perms.has("READ_CALL_LOG") || perms.has("ANSWER_PHONE_CALLS")) findings.push(f("apk_calls", "medium", "Wants access to your calls", "It asks for your call log or to answer calls."));
  if (BAIT.test(apk.label) || BAIT.test(apk.packageName)) {
    findings.push(f("apk_bait", "high", "Pretends to be official", `"${apk.label}" sounds like a bank, KYC, challan or government app. Real ones are only on the Play Store.`));
  }
  if (apk.alreadyInstalled) findings.push(f("apk_installed", "medium", "Already installed on this phone", "Find it in App Safety and remove it if you did not want it."));
  const { score, level } = scoreFindings(findings);
  return { app: apk, findings, score, level };
}

/** 0–100 phone score for the dashboard: starts at 100 and drops for each risky app. */
export function phoneScore(verdicts: AppVerdict[]): number {
  const high = verdicts.filter((v) => v.level === "high").length;
  const medium = verdicts.filter((v) => v.level === "medium").length;
  return Math.max(0, Math.round(100 - high * 25 - medium * 8));
}

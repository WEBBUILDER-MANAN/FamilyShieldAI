// Firebase Cloud Messaging (HTTP v1) helpers. The service-account JSON lives only in the Edge Function
// secret FCM_SERVICE_ACCOUNT; it is never sent to the app.

export interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface PushAlert {
  id: string;
  kind: "scam_warning" | "family_alert" | "emergency" | "circuit_breaker" | "system";
  severity: "info" | "low" | "medium" | "high";
  title: string;
  body: string;
  sender_name?: string | null;
}

export type ServiceAccountProblem = "missing" | "not_json" | "missing_fields";

/**
 * Accepts the service-account JSON as pasted in the dashboard, also when it was wrapped in
 * quotes, base64-encoded, or had its newlines escaped twice. Never returns or logs the value.
 */
export function inspectServiceAccount(raw: string | undefined): { sa: ServiceAccount | null; problem?: ServiceAccountProblem } {
  const text = (raw ?? "").trim();
  if (!text) return { sa: null, problem: "missing" };
  const candidates: string[] = [text];
  if (/^['"]/.test(text) && text.endsWith(text[0])) candidates.push(text.slice(1, -1));
  if (/^[A-Za-z0-9+/=\s]+$/.test(text)) {
    try { candidates.push(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, "")), (c) => c.charCodeAt(0)))); } catch { /* not base64 */ }
  }
  let parsedAny = false;
  for (const c of candidates) {
    let v: unknown;
    try { v = JSON.parse(c); } catch { continue; }
    if (typeof v === "string") { try { v = JSON.parse(v); } catch { continue; } }
    parsedAny = true;
    const sa = v as Record<string, unknown>;
    if (typeof sa?.project_id === "string" && typeof sa?.client_email === "string" && typeof sa?.private_key === "string") {
      return { sa: { project_id: sa.project_id, client_email: sa.client_email, private_key: sa.private_key.replace(/\\n/g, "\n") } };
    }
  }
  return { sa: null, problem: parsedAny ? "missing_fields" : "not_json" };
}

export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  return inspectServiceAccount(raw).sa;
}

/** Urgent alerts use a high-importance channel (heads-up, sound); everything else a normal one. */
export function isUrgent(a: Pick<PushAlert, "kind" | "severity">): boolean {
  return a.kind === "emergency" || a.kind === "circuit_breaker" || a.severity === "high";
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Builds one FCM v1 message. Content is hidden on a locked screen (visibility PRIVATE). */
export function buildMessage(token: string, a: PushAlert) {
  const urgent = isUrgent(a);
  const from = a.sender_name ? `${a.sender_name}: ` : "";
  return {
    message: {
      token,
      notification: { title: clip(a.title, 120), body: clip(`${from}${a.body}`.trim() || "Open FamilyShield to view.", 240) },
      data: { alert_id: a.id, kind: a.kind },
      android: {
        priority: urgent ? "HIGH" : "NORMAL",
        ttl: "86400s",
        collapse_key: a.id,
        notification: {
          channel_id: urgent ? "fs_urgent" : "fs_alerts",
          icon: "ic_stat_shield",
          color: urgent ? "#BA1A1A" : "#1E40AF",
          tag: a.id,
          visibility: "PRIVATE",
          notification_priority: urgent ? "PRIORITY_HIGH" : "PRIORITY_DEFAULT",
        },
      },
    },
  };
}

/** True when FCM says the token is dead and should be deleted. */
export function isDeadToken(status: number, body: string): boolean {
  if (status === 404) return true;
  return status === 400 && /UNREGISTERED|registration token|INVALID_ARGUMENT.*token/i.test(body);
}

const b64url = (data: ArrayBuffer | string) =>
  btoa(typeof data === "string" ? data : String.fromCharCode(...new Uint8Array(data)))
    .replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

let cached: { token: string; exp: number; email: string } | null = null;

export async function getAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.email === sa.client_email && cached.exp - 120 > now) return cached.token;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${header}.${claims}.${b64url(sig)}` }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error(`Google OAuth failed (${res.status}): ${data.error_description ?? data.error ?? "unknown"}`);
  cached = { token: data.access_token, exp: now + Number(data.expires_in ?? 3600), email: sa.client_email };
  return cached.token;
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

import { createClient } from "npm:@supabase/supabase-js@2";
import { json } from "../_shared/cors.ts";
import { buildMessage, getAccessToken, inspectServiceAccount, isDeadToken, safeEqual, type PushAlert } from "../_shared/fcm.ts";

// Called only by the database (pg_net trigger on public.alerts), authenticated with a shared secret.
// It is not callable by app users: verify_jwt is off but every request must carry x-push-secret.
Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const expected = Deno.env.get("PUSH_WEBHOOK_SECRET") ?? "";
  const given = req.headers.get("x-push-secret") ?? "";
  if (!expected || !safeEqual(given, expected)) return json({ error: "forbidden" }, 403);

  const { alert_id } = await req.json().catch(() => ({}));
  if (typeof alert_id !== "string" || !/^[0-9a-f-]{36}$/i.test(alert_id)) return json({ error: "bad_request" }, 400);

  const { sa, problem } = inspectServiceAccount(Deno.env.get("FCM_SERVICE_ACCOUNT"));
  if (!sa) return json({ error: "push_not_configured", detail: problem }, 503);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: alert } = await admin.from("alerts")
    .select("id,user_id,kind,severity,title,body,read_at,sender:profiles!alerts_sender_id_fkey(full_name)")
    .eq("id", alert_id).maybeSingle();
  if (!alert) return json({ sent: 0, reason: "alert_not_found" });
  if (alert.read_at) return json({ sent: 0, reason: "already_read" });

  const { data: devices } = await admin.from("push_devices").select("id,token").eq("user_id", alert.user_id);
  if (!devices?.length) return json({ sent: 0, reason: "no_devices" });

  const payload: PushAlert = {
    id: alert.id, kind: alert.kind, severity: alert.severity, title: alert.title, body: alert.body,
    sender_name: (alert.sender as { full_name?: string } | null)?.full_name ?? null,
  };

  let accessToken: string;
  try {
    accessToken = await getAccessToken(sa);
  } catch (e) {
    console.error("FCM auth failed", e instanceof Error ? e.message : e);
    return json({ error: "fcm_auth_failed" }, 502);
  }

  let sent = 0;
  const dead: string[] = [];
  await Promise.all(devices.map(async (d) => {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(buildMessage(d.token, payload)),
    }).catch((e) => { console.error("FCM network error", e); return null; });
    if (!res) return;
    if (res.ok) { sent++; return; }
    const text = await res.text().catch(() => "");
    if (isDeadToken(res.status, text)) dead.push(d.id);
    else console.error("FCM send failed", res.status, text.slice(0, 300));
  }));
  if (dead.length) await admin.from("push_devices").delete().in("id", dead);
  return json({ sent, removed: dead.length });
});

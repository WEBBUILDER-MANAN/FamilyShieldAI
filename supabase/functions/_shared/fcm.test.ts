import { assert, assertEquals } from "jsr:@std/assert@1";
import { buildMessage, isDeadToken, isUrgent, parseServiceAccount, safeEqual } from "./fcm.ts";

const alert = { id: "11111111-1111-4111-8111-111111111111", kind: "emergency" as const, severity: "high" as const,
  title: "Emergency", body: "Please call me now", sender_name: "Anita" };

Deno.test("urgent alerts use the high-importance channel and hide content on lock screen", () => {
  const m = buildMessage("tok", alert).message;
  assertEquals(m.android.notification.channel_id, "fs_urgent");
  assertEquals(m.android.priority, "HIGH");
  assertEquals(m.android.notification.visibility, "PRIVATE");
  assertEquals(m.notification.body, "Anita: Please call me now");
  assertEquals(m.data.alert_id, alert.id);
});

Deno.test("routine alerts use the normal channel; long text is clipped", () => {
  const m = buildMessage("tok", { ...alert, kind: "family_alert", severity: "info", body: "x".repeat(500), sender_name: null }).message;
  assertEquals(m.android.notification.channel_id, "fs_alerts");
  assert(m.notification.body.length <= 240);
  assert(!isUrgent({ kind: "scam_warning", severity: "medium" }));
  assert(isUrgent({ kind: "circuit_breaker", severity: "info" }));
});

Deno.test("dead tokens are detected", () => {
  assert(isDeadToken(404, ""));
  assert(isDeadToken(400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}'));
  assert(!isDeadToken(500, "UNREGISTERED"));
  assert(!isDeadToken(429, ""));
});

Deno.test("service account parsing and secret comparison", () => {
  assertEquals(parseServiceAccount("nope"), null);
  assertEquals(parseServiceAccount(JSON.stringify({ project_id: "p" })), null);
  assertEquals(parseServiceAccount(JSON.stringify({ project_id: "p", client_email: "e", private_key: "k", x: 1 }))?.project_id, "p");
  assert(safeEqual("abc", "abc"));
  assert(!safeEqual("abc", "abd"));
  assert(!safeEqual("abc", "abcd"));
});

Deno.test("inspectServiceAccount tolerates quoted, base64 and double-encoded values", async () => {
  const { inspectServiceAccount } = await import("./fcm.ts");
  const obj = { project_id: "p", client_email: "e@x", private_key: "-----BEGIN PRIVATE KEY-----\nAAA\n-----END PRIVATE KEY-----\n" };
  const j = JSON.stringify(obj);
  for (const raw of [j, `'${j}'`, btoa(j), JSON.stringify(j), `  ${j}\n`]) {
    const r = inspectServiceAccount(raw);
    if (!r.sa || r.sa.project_id !== "p" || !r.sa.private_key.includes("\nAAA\n")) throw new Error(`failed for ${raw.slice(0, 10)}`);
  }
  if (inspectServiceAccount("").problem !== "missing") throw new Error("missing");
  if (inspectServiceAccount("{not json").problem !== "not_json") throw new Error("not_json");
  if (inspectServiceAccount('{"a":1}').problem !== "missing_fields") throw new Error("fields");
});

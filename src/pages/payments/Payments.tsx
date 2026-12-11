import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Field";

interface Req {
  id: string; group_id: string; requester_id: string; recipient_name: string; recipient_identifier: string;
  amount: number; payment_reason: string; recipient_known: boolean; status: string; expires_at: string; created_at: string;
  risk: { risk_level: string; risk_score: number; explanation: string; recommended_actions: string[] } | null; evidence_path: string | null;
  requester: { full_name: string } | null; payment_audit_logs: { id: number; notes: string | null }[];
}
const LABEL: Record<string, string> = {
  pending: "Awaiting review", approved: "Family Approved", rejected: "Family Rejected",
  more_information_required: "More information needed", cancelled: "Cancelled", expired: "Expired",
};

export default function Payments() {
  const prefill = useLocation().state as { payee?: string; amount?: string; reason?: string } | null;
  const [rows, setRows] = useState<Req[]>([]);
  const [me, setMe] = useState("");
  const [reviews, setReviews] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    const { data: auth } = await supabase.auth.getUser();
    setMe(auth.user?.id ?? "");
    const res = await supabase.from("payment_requests")
      .select("*, requester:profiles!payment_requests_requester_id_fkey(full_name), payment_audit_logs(id, notes)")
      .order("created_at", { ascending: false }).limit(50);
    if (res.error) setError(res.error.message);
    const list = (res.data ?? []) as Req[];
    const map: Record<string, boolean> = {};
    for (const g of new Set(list.map((r) => r.group_id))) {
      map[g] = Boolean((await supabase.rpc("can_review_payments", { p_group: g })).data);
    }
    setReviews(map); setRows(list); setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const channel = supabase?.channel("payments")
      .on("postgres_changes", { event: "*", schema: "public", table: "payment_requests" }, () => void load()).subscribe();
    return () => { if (channel) void supabase?.removeChannel(channel); };
  }, [load]);

  async function call(fn: string, args: object) {
    if (!supabase) return false;
    setBusy(true); setError("");
    const { error } = await supabase.rpc(fn, args);
    if (error) setError(error.message);
    await load(); setBusy(false);
    return !error;
  }

  async function assess(id: string) {
    setBusy(true); setError("");
    const { error } = await supabase!.functions.invoke("assess-payment", { body: { id } });
    if (error) setError("AI risk assessment is unavailable. You can still review the request yourself.");
    await load(); setBusy(false);
  }

  async function upload(id: string, file?: File) {
    if (!file) return;
    setBusy(true); setError("");
    const path = `${me}/${id}-${Date.now()}`;
    const { error } = await supabase!.storage.from("payment-evidence").upload(path, file);
    if (error) { setError(error.message); setBusy(false); return; }
    await call("attach_payment_evidence", { p_request: id, p_path: path });
  }

  async function view(path: string) {
    const { data, error } = await supabase!.storage.from("payment-evidence").createSignedUrl(path, 60);
    if (error) setError(error.message); else window.location.assign(data.signedUrl);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await call("create_payment_request", {
      p_name: f.get("name"), p_identifier: f.get("identifier"), p_amount: Number(f.get("amount")),
      p_reason: f.get("reason"), p_known: f.get("known") === "on",
    });
    if (ok) form.reset();
  }

  function act(r: Req, status: string, ask: string) {
    let notes: string | null = null;
    if (status === "pending" || status === "more_information_required") {
      notes = window.prompt(ask)?.trim().slice(0, 500) || null;
      if (!notes) return;
    } else if (!window.confirm(ask)) return;
    void call("update_payment_request", { p_request: r.id, p_status: status, p_notes: notes });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-32">
      <PageHeader title="Payment Guardian" subtitle="Ask family before you pay" back />
      {!supabase && <Card className="p-4">Payment approval needs a connected Supabase project. It is not available in demo mode.</Card>}
      {error && <p role="alert" className="text-body text-error">{error}</p>}
      {supabase && (
        <Card className="p-4">
          <form onSubmit={submit} className="space-y-3">
            <h2 className="text-title">Request Payment Approval</h2>
            <p className="text-body">Never share your UPI PIN, OTP, banking password or card security details.</p>
            <Input label="Recipient name" name="name" required maxLength={100} defaultValue={prefill?.payee} />
            <Input label="UPI ID or payment identifier" name="identifier" required maxLength={100} defaultValue={prefill?.reason?.split("to ")[1]} />
            <Input label="Amount (₹)" name="amount" type="number" min="1" step="0.01" required defaultValue={prefill?.amount} />
            <Input label="Reason for payment" name="reason" required maxLength={500} defaultValue={prefill?.reason} />
            <label className="flex items-center gap-2 text-body"><input type="checkbox" name="known" /> I know this recipient</label>
            <Button type="submit" full disabled={busy}>Send for Family Approval</Button>
          </form>
        </Card>
      )}
      {loading && <p className="text-body">Loading…</p>}
      {!loading && supabase && !rows.length && <p className="text-body">No payment requests yet.</p>}
      {rows.map((r) => {
        const open = ["pending", "more_information_required"].includes(r.status) && new Date(r.expires_at) > new Date();
        const mine = r.requester_id === me;
        return (
          <Card key={r.id} className="space-y-2 p-4">
            <p className="text-title">₹{Number(r.amount).toLocaleString("en-IN")} to {r.recipient_name}</p>
            <p className="text-body">{r.requester?.full_name} · {r.recipient_identifier} · {r.recipient_known ? "Known" : "Unknown"} recipient</p>
            <p className="text-body">{r.payment_reason}</p>
            {r.payment_audit_logs.filter((l) => l.notes).map((l) => <p key={l.id} className="text-body">Note: {l.notes}</p>)}
            <p className="text-body">{LABEL[!open && ["pending", "more_information_required"].includes(r.status) ? "expired" : r.status]} · {new Date(r.created_at).toLocaleString("en-IN")}</p>
            {r.risk ? (
              <div className="text-body">
                <p className="text-title">AI risk: {r.risk.risk_level} ({r.risk.risk_score}/100)</p>
                <p>{r.risk.explanation}</p>
                {r.risk.recommended_actions.map((a) => <p key={a}>• {a}</p>)}
                <p>AI can be wrong. This does not guarantee the payment is safe.</p>
              </div>
            ) : open && <Button variant="tonal" disabled={busy} onClick={() => assess(r.id)}>Check risk with AI</Button>}
            {r.evidence_path && <Button variant="tonal" onClick={() => view(r.evidence_path!)}>View evidence</Button>}
            {open && mine && (
              <label className="block text-body">Add a screenshot or PDF (max 5 MB)
                <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={busy} onChange={(e) => void upload(r.id, e.target.files?.[0])} />
              </label>
            )}
            {open && !mine && reviews[r.group_id] && r.status === "pending" && (
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => act(r, "approved", "Approve this request? This does not send money.")}>Approve</Button>
                <Button disabled={busy} variant="tonal" onClick={() => act(r, "rejected", "Reject this request?")}>Reject</Button>
                <Button disabled={busy} variant="tonal" onClick={() => act(r, "more_information_required", "What do you need to know?")}>Ask for more information</Button>
              </div>
            )}
            {open && mine && (
              <div className="flex flex-wrap gap-2">
                {r.status === "more_information_required" && <Button disabled={busy} onClick={() => act(r, "pending", "Add the information requested")}>Add information</Button>}
                <Button disabled={busy} variant="tonal" onClick={() => act(r, "cancelled", "Cancel this request?")}>Cancel request</Button>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

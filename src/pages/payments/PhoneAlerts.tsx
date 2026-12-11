import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Field";

interface Check { number: string; label: string; level: string; score: number; explanation: string; actions: string[] }

export default function PhoneAlerts() {
  const [check, setCheck] = useState<Check | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("phone_safety_alerts").select("*").order("created_at", { ascending: false }).limit(30);
    if (error) setMessage(error.message);
    setHistory(data ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function assess(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const number = String(f.get("number")).replace(/[^0-9+]/g, ""), label = String(f.get("label"));
    setBusy(true); setCheck(null); setMessage("");
    const { data, error } = await supabase!.functions.invoke("check-link", { body: { text: number, source: "call" } });
    setBusy(false);
    if (error || !data?.result) return setMessage("Phone Risk Assessment Unavailable. We could not assess the available caller information.");
    const r = data.result;
    setCheck({ number, label, level: r.risk_level, score: r.risk_score, explanation: r.explanation, actions: r.recommended_actions ?? [] });
  }

  async function share() {
    if (!check || !window.confirm("Share this number and assessment with your family?")) return;
    setBusy(true);
    const { error } = await supabase!.rpc("share_phone_alert", { p_number: check.number, p_label: check.label, p_level: check.level, p_explanation: check.explanation });
    setBusy(false);
    setMessage(error ? error.message : "Shared with your family.");
    await load();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-32">
      <PageHeader title="Phone Alerts" subtitle="Manual caller reports" back />
      {!supabase ? <Card className="p-4">This needs a connected Supabase project. It is not available in demo mode.</Card> : (
        <Card className="p-4">
          <form onSubmit={assess} className="space-y-3">
            <Input label="Phone number" name="number" type="tel" required minLength={7} maxLength={20} />
            <Input label="What did the caller say or claim?" name="label" maxLength={100} />
            <Button type="submit" full disabled={busy}>Check number</Button>
          </form>
        </Card>
      )}
      {message && <p role="status" className="text-body">{message}</p>}
      {check && (
        <Card className="space-y-2 p-4">
          <p className="text-title">{check.level} risk ({check.score}/100)</p>
          <p className="text-body">{check.explanation}</p>
          {check.actions.map((a) => <p key={a} className="text-body">• {a}</p>)}
          <p className="text-body">Based only on the number. It does not guarantee the caller is safe.</p>
          <Button disabled={busy} onClick={share}>Share with family</Button>
        </Card>
      )}
      {history.map((h) => (
        <Card key={h.id} className="space-y-1 p-4">
          <p className="text-title">{h.phone_number} · {h.risk_level} risk</p>
          {h.caller_label && <p className="text-body">{h.caller_label}</p>}
          <p className="text-body">{h.explanation}</p>
          <p className="text-body">Manual report · {new Date(h.created_at).toLocaleString("en-IN")}</p>
        </Card>
      ))}
    </div>
  );
}

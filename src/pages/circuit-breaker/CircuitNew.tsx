import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, Building2, IndianRupee, Send, Users } from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { formatINR } from "../../lib/format";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, Select, TextArea } from "../../components/ui/Field";
import { EmptyState, ErrorState, InlineNotice, ListSkeleton } from "../../components/ui/States";
import { PAYMENT_APPROVAL_NOTE, PRESSURE_FLAGS } from "./meta";
import { cn } from "../../lib/cn";

export default function CircuitNew() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const fam = useAsync(() => backend.family.get(), []);
  const approvers = (fam.data?.members ?? []).filter((m) => m.can_approve_requests && m.user_id !== user?.id);
  // Prefill from a scanned payment QR (Link & QR Check). Nothing is paid: this only asks family.
  const prefill = (useLocation().state ?? {}) as { amount?: string; payee?: string; recipient?: string; reason?: string; knownCompany?: boolean };
  const [amount, setAmount] = useState(prefill.amount ?? "");
  const [payee, setPayee] = useState(prefill.payee ?? "");
  const [recipient, setRecipient] = useState(prefill.recipient ?? "");
  const [knownCompany, setKnownCompany] = useState(Boolean(prefill.knownCompany));
  const [reason, setReason] = useState(prefill.reason ?? "");
  const [approver, setApprover] = useState("");
  const [flags, setFlags] = useState<string[]>([]);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = Number(amount.replace(/,/g, ""));
  const unknownRecipient = Boolean(recipient.trim()) && !knownCompany;
  const authorityApprovers = unknownRecipient
    ? approvers.filter((member) => member.role === "owner" || member.role === "guardian")
    : approvers;
  const approverId = approver || authorityApprovers[0]?.user_id || "";

  const errs = {
    amount: !(value > 0) ? "Enter an amount." : value > 10_000_000 ? "Maximum ₹1,00,00,000." : null,
    payee: !payee.trim() ? "Who is asking to be paid?" : null,
    recipient: !recipient.trim() ? "Enter the phone number or payment account." : null,
    reason: reason.trim().length < 5 ? "Briefly describe why." : null,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(errs).some(Boolean) || !approverId) return;
    setBusy(true);
    setError(null);
    try {
      const id = await backend.circuit.create({ approver_id: approverId, amount: Math.round(value * 100) / 100, payee_label: payee.trim(), reason: reason.trim(), pressure_flags: flags });
      toast("Request sent for family approval");
      navigate(`/circuit/${id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create request");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader title="New approval request" subtitle="Pause and let a trusted family member review this payment." back="/circuit" />
      {fam.loading && !fam.data ? <ListSkeleton /> : fam.error ? <ErrorState error={fam.error} onRetry={fam.reload} /> : approvers.length === 0 ? (
        <EmptyState icon={<Users className="size-7" />} title="Add an approver first" body="Invite a family member and allow them to approve payments. They'll review your requests."
          action={<Button onClick={() => navigate("/family")}>Go to Family</Button>} />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <InlineNotice tone="warning" icon={<Building2 className="size-4" />}>{PAYMENT_APPROVAL_NOTE} Never enter bank details, UPI PINs or OTPs.</InlineNotice>
          {error && <InlineNotice tone="error" icon={<AlertTriangle className="size-4" />}>{error}</InlineNotice>}
          <Card className="flex flex-col gap-4">
            <Input label="Amount (₹)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ""))}
              icon={<IndianRupee className="size-5" />} className="font-mono text-[20px] tabular" placeholder="45,000"
              error={touched ? errs.amount : null} hint={value > 0 && !errs.amount ? formatINR(value) : undefined} />
            <Input label="Who wants to be paid?" value={payee} onChange={(e) => setPayee(e.target.value)} maxLength={80} placeholder="e.g. 'Officer Sharma' or an unknown UPI name" error={touched ? errs.payee : null} />
            <TextArea label="Why are they asking?" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} placeholder="e.g. Says my Aadhaar is linked to a money-laundering case" error={touched ? errs.reason : null} />
            <Select label="Who should approve?" value={approverId} onChange={(e) => setApprover(e.target.value)}>
              {unknownRecipient ? authorityApprovers.map((m) => <option key={m.user_id} value={m.user_id}>{m.full_name}{m.relationship ? ` (${m.relationship})` : ""}</option>) : approvers.map((m) => <option key={m.user_id} value={m.user_id}>{m.full_name}{m.relationship ? ` (${m.relationship})` : ""}</option>)}
            </Select>
            <Input label="Recipient phone number or UPI ID" value={recipient} onChange={(e) => setRecipient(e.target.value)} maxLength={120} placeholder="e.g. 98765 43210 or name@bank" error={touched ? errs.recipient : null} />
            <label className="flex cursor-pointer items-start gap-3 rounded-md bg-surface-low p-3">
              <input type="checkbox" checked={knownCompany} onChange={(e) => setKnownCompany(e.target.checked)} className="mt-0.5 size-5 accent-[#2547BD]" />
              <span><span className="block text-title">This is a verified company or known recipient</span><span className="block text-body text-on-surface-variant">Leave unchecked for an unknown number, unknown UPI ID or unverified seller.</span></span>
            </label>
            {unknownRecipient && <InlineNotice tone="error" icon={<AlertTriangle className="size-4" />}>This recipient is unknown or unverified. A family approver must approve it before you continue.</InlineNotice>}
          </Card>
          <Card>
            <p className="text-title">Is any of this happening?</p>
            <p className="mb-3 text-body text-on-surface-variant">Tick all that apply. Your approver will see these.</p>
            <div className="flex flex-col gap-2">
              {PRESSURE_FLAGS.map((f) => {
                const on = flags.includes(f.id);
                return (
                  <label key={f.id} className={cn("flex cursor-pointer items-start gap-3 rounded-md p-3 ring-1 transition-colors", on ? "bg-error-container/40 ring-error/40" : "ring-outline-variant/60")}>
                    <input type="checkbox" checked={on} onChange={() => setFlags(on ? flags.filter((x) => x !== f.id) : [...flags, f.id])} className="mt-0.5 size-5 accent-[#BA1A1A]" />
                    <span className="text-body-lg">{f.label}</span>
                  </label>
                );
              })}
            </div>
            {flags.length > 0 && (
              <div className="mt-4"><InlineNotice tone="error" icon={<AlertTriangle className="size-4" />}>
                <strong>These are classic scam signs.</strong> Government agencies never demand payments like this. Please stop and call your family now.
              </InlineNotice></div>
            )}
          </Card>
          <Button type="submit" size="lg" full loading={busy} icon={<Send className="size-5" />}>Request approval</Button>
        </form>
      )}
    </Page>
  );
}

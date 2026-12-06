import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, Check, FlaskConical, X } from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { formatINR, fullDate, relativeTime } from "../../lib/format";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { TextArea } from "../../components/ui/Field";
import { EmptyState, ErrorState, InlineNotice, Skeleton } from "../../components/ui/States";
import { PRESSURE_FLAGS, SIMULATION_NOTE, STATUS_META, StatusBadge } from "./meta";
import { cn } from "../../lib/cn";

const ACTION_LABEL = { created: "Request created", approved: "Approved", rejected: "Rejected", cancelled: "Cancelled" } as const;

export default function CircuitDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useAsync(() => backend.circuit.get(id), [id]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => backend.circuit.subscribe(() => void reload()), [reload]);

  if (loading && !data) return <Page><PageHeader title="Request" back="/circuit" /><Skeleton className="h-64 rounded-lg" /></Page>;
  if (error) return <Page><PageHeader title="Request" back="/circuit" /><ErrorState error={error} onRetry={reload} /></Page>;
  if (!data) return <Page><PageHeader title="Request" back="/circuit" /><EmptyState icon={<X className="size-7" />} title="Request not found" body="It may have been removed, or you don't have access." /></Page>;

  const { request: r, history } = data;
  const demo = backend.mode === "demo";
  const isApprover = r.approver_id === user?.id || demo;
  const isRequester = r.requester_id === user?.id;
  const pending = r.status === "pending";
  const meta = STATUS_META[r.status];

  const act = async (key: string, fn: () => Promise<void>, msg: string) => {
    setBusy(key);
    try {
      await fn();
      toast(msg);
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Something went wrong", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page>
      <PageHeader title="Approval request" back="/circuit" />
      <Card className="flex flex-col items-center text-center">
        <StatusBadge status={r.status} />
        <p className="mt-3 font-mono text-[40px] font-semibold leading-tight tracking-tight text-on-surface tabular">{formatINR(r.amount)}</p>
        <p className="mt-1 text-body-lg text-on-surface-variant"><strong className="text-on-surface">{r.requester_name}</strong> wants to pay <strong className="text-on-surface">{r.payee_label}</strong></p>
        <p className="mt-1 text-label text-outline">{fullDate(r.created_at)}</p>
        <div className="mt-4 w-full rounded-md bg-surface-low p-4 text-left">
          <p className="text-label text-on-surface-variant">Reason given</p>
          <p className="mt-1 text-body-lg">{r.reason}</p>
        </div>
        {r.pressure_flags.length > 0 && (
          <div className="mt-3 w-full rounded-md bg-error-container/50 p-4 text-left">
            <p className="flex items-center gap-2 text-label-lg text-on-error-container"><AlertTriangle className="size-4" /> Warning signs reported</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-body">
              {r.pressure_flags.map((f) => <li key={f}>{PRESSURE_FLAGS.find((p) => p.id === f)?.label ?? f}</li>)}
            </ul>
          </div>
        )}
      </Card>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-label text-warning"><FlaskConical className="size-3.5" /> {SIMULATION_NOTE}</p>

      {pending && isApprover && (
        <Card className="mt-4 flex flex-col gap-4">
          {demo && <InlineNotice tone="warning" icon={<FlaskConical className="size-4" />}>Demo: you're acting as <strong>{r.approver_name}</strong>. Online, only they would see these buttons on their own phone.</InlineNotice>}
          <div>
            <p className="text-title-lg">Your decision</p>
            <p className="text-body text-on-surface-variant">Call {r.requester_name.split(" ")[0]} first if anything feels wrong.</p>
          </div>
          <TextArea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="e.g. Don't pay — I'm calling you now." />
          <div className="flex gap-3">
            <Button variant="danger" full size="lg" icon={<X className="size-5" />} loading={busy === "rejected"} disabled={Boolean(busy)}
              onClick={() => act("rejected", () => backend.circuit.decide(r.id, "rejected", note.trim()), "Request rejected")}>Reject</Button>
            <Button variant="success" full size="lg" icon={<Check className="size-5" />} loading={busy === "approved"} disabled={Boolean(busy)}
              onClick={() => act("approved", () => backend.circuit.decide(r.id, "approved", note.trim()), "Request approved")}>Approve</Button>
          </div>
        </Card>
      )}

      {pending && isRequester && !demo && (
        <Card className="mt-4">
          <p className="text-title">Waiting for {r.approver_name}</p>
          <p className="mt-1 text-body text-on-surface-variant">They've been alerted. Don't pay until they respond — real officials will never mind you checking.</p>
          <Button variant="ghost" full className="mt-3 text-error" loading={busy === "cancel"} onClick={() => act("cancel", () => backend.circuit.cancel(r.id), "Request cancelled")}>Cancel request</Button>
        </Card>
      )}

      {r.status === "rejected" && isRequester && (
        <div className="mt-4"><InlineNotice tone="error" icon={<AlertTriangle className="size-4" />}>
          <strong>Your family asked you not to pay.</strong> If someone is still pressuring you, hang up and call <a href="tel:1930" className="font-semibold underline">1930</a>.
        </InlineNotice></div>
      )}
      {r.decision_note && (
        <Card className="mt-4">
          <p className="text-label text-on-surface-variant">Note from {r.approver_name}</p>
          <p className="mt-1 text-body-lg">“{r.decision_note}”</p>
        </Card>
      )}

      <h2 className="mb-3 mt-7 text-title-lg">Timeline</h2>
      <Card>
        <ol className="relative">
          {history.map((h, i) => {
            const m = h.action === "created" ? STATUS_META.pending : STATUS_META[h.action];
            return (
              <li key={h.id} className="relative flex gap-4 pb-5 last:pb-0">
                {i < history.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-24px)] w-px bg-outline-variant" />}
                <span className={cn("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full",
                  h.action === "approved" ? "bg-success-container text-success" : h.action === "rejected" ? "bg-error-container text-error" : h.action === "cancelled" ? "bg-surface-container text-outline" : "bg-primary-soft text-primary")}>
                  <m.Icon className="size-4" />
                </span>
                <div className="flex-1 pt-1">
                  <p className="text-title">{ACTION_LABEL[h.action]} <span className="font-normal text-on-surface-variant">by {h.actor_name}</span></p>
                  {h.note && <p className="mt-0.5 text-body text-on-surface-variant">“{h.note}”</p>}
                  <p className="mt-0.5 font-mono text-[12px] text-outline">{relativeTime(h.created_at)}</p>
                </div>
              </li>
            );
          })}
          {pending && (
            <li className="relative flex gap-4 pt-5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-warning text-warning"><meta.Icon className="size-4" /></span>
              <p className="pt-1 text-body text-on-surface-variant">Waiting for {r.approver_name}…</p>
            </li>
          )}
        </ol>
      </Card>
    </Page>
  );
}

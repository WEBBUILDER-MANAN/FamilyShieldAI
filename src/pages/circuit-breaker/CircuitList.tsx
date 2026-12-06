import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FlaskConical, HandCoins, Plus, ShieldCheck } from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import { formatINR, relativeTime } from "../../lib/format";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ListGroup, ListRow } from "../../components/ui/ListRow";
import { Segmented } from "../../components/ui/Toggle";
import { EmptyState, ErrorState, ListSkeleton } from "../../components/ui/States";
import { SIMULATION_NOTE, StatusBadge } from "./meta";

export default function CircuitList() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"mine" | "approve">("mine");
  const { data, error, loading, reload } = useAsync(() => backend.circuit.list(), []);
  useEffect(() => backend.circuit.subscribe(() => void reload()), [reload]);

  const demo = backend.mode === "demo";
  const mine = (data ?? []).filter((r) => r.requester_id === user?.id);
  const toApprove = (data ?? []).filter((r) => r.approver_id === user?.id || (demo && r.requester_id === user?.id));
  const list = tab === "mine" ? mine : toApprove;
  const pendingCount = toApprove.filter((r) => r.status === "pending").length;

  return (
    <Page>
      <PageHeader title="Family Circuit Breaker" subtitle="Pause big, pressured payments until someone you trust agrees." back />
      <Card className="mb-5 flex gap-3 bg-[linear-gradient(135deg,#EFEFFF,#FFFFFF)]">
        <ShieldCheck className="mt-0.5 size-6 shrink-0 text-primary" strokeWidth={1.75} />
        <div>
          <p className="text-title">How it works</p>
          <p className="mt-1 text-body text-on-surface-variant">Before sending a large amount someone is pressuring you to pay, create a request. Your chosen family approver gets an alert and can approve or stop it. Every decision is recorded.</p>
          <p className="mt-2 flex items-center gap-1.5 text-label text-warning"><FlaskConical className="size-3.5" /> {SIMULATION_NOTE}</p>
        </div>
      </Card>

      <Link to="/circuit/new"><Button full size="lg" icon={<Plus className="size-5" />}>New approval request</Button></Link>

      <div className="mt-6">
        <Segmented label="Requests" value={tab} onChange={setTab} options={[
          { value: "mine", label: "My requests" },
          { value: "approve", label: demo ? "Approver view" : "To approve", count: pendingCount },
        ]} />
      </div>
      <div className="mt-4">
        {loading && !data ? <ListSkeleton /> : error ? <ErrorState error={error} onRetry={reload} /> : list.length === 0 ? (
          <EmptyState icon={<HandCoins className="size-7" />} title={tab === "mine" ? "No requests yet" : "Nothing to approve"}
            body={tab === "mine" ? "Your transaction history will appear here." : "When a family member asks for approval, it shows up here."} />
        ) : (
          <ListGroup>
            {list.map((r) => (
              <ListRow key={r.id} to={`/circuit/${r.id}`}
                title={<span className="font-mono tabular">{formatINR(r.amount)}</span>}
                subtitle={`${tab === "mine" ? `To ${r.payee_label} · approver ${r.approver_name}` : `${r.requester_name} → ${r.payee_label}`} · ${relativeTime(r.created_at)}`}
                trailing={<StatusBadge status={r.status} />} chevron={false} />
            ))}
          </ListGroup>
        )}
      </div>
    </Page>
  );
}

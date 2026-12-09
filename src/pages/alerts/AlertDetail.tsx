import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, BellOff, Phone, Trash2 } from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useToast } from "../../hooks/useToast";
import { refreshUnreadAlerts } from "../../hooks/useUnreadAlerts";
import { fullDate } from "../../lib/format";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { RegionalTools } from "../../components/VoiceControls";
import { AlertIcon, KIND_LABEL } from "./alertMeta";

export default function AlertDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: a, error, loading, reload } = useAsync(() => backend.alerts.get(id), [id]);

  useEffect(() => {
    if (a && !a.read_at) void backend.alerts.markRead(a.id).then(refreshUnreadAlerts).catch(() => undefined);
  }, [a]);

  if (loading && !a) return <Page><PageHeader title="Alert" back="/alerts" /><Skeleton className="h-48 rounded-lg" /></Page>;
  if (error) return <Page><PageHeader title="Alert" back="/alerts" /><ErrorState error={error} onRetry={reload} /></Page>;
  if (!a) return <Page><PageHeader title="Alert" back="/alerts" /><EmptyState icon={<BellOff className="size-7" />} title="Alert not found" body="It may have been deleted." /></Page>;

  const link = a.related_id
    ? a.kind === "circuit_breaker" ? { to: `/circuit/${a.related_id}`, label: "Open request" }
      : a.kind === "scam_warning" ? { to: `/history/${a.related_id}`, label: "View scan report" } : null
    : null;

  return (
    <Page>
      <PageHeader title="" back="/alerts" />
      <Card>
        <div className="flex items-center gap-3">
          <AlertIcon alert={a} />
          <div className="flex flex-wrap gap-2">
            <Badge tone="primary">{KIND_LABEL[a.kind]}</Badge>
            {a.severity === "high" && <Badge tone="error">High priority</Badge>}
          </div>
        </div>
        <h1 className="mt-4 text-headline">{a.title}</h1>
        <p className="mt-1 text-label text-outline">{fullDate(a.created_at)}{a.sender_name ? ` · from ${a.sender_name}` : ""}</p>
        <p className="mt-4 whitespace-pre-line text-body-lg text-on-surface-variant">{a.body}</p>
        <RegionalTools text={`${a.title}\n${a.body}`} className="mt-4" />
      </Card>
      <div className="mt-4 flex flex-col gap-3">
        {link && <Link to={link.to}><Button full size="lg" trailingIcon={<ArrowRight className="size-5" />}>{link.label}</Button></Link>}
        {a.kind === "emergency" && <a href="tel:1930"><Button variant="danger" full size="lg" icon={<Phone className="size-5" />}>Call cyber helpline 1930</Button></a>}
        <Button variant="ghost" full className="text-error" icon={<Trash2 className="size-4" />} onClick={async () => {
          try {
            await backend.alerts.remove(a.id);
            void refreshUnreadAlerts();
            toast("Alert deleted");
            navigate("/alerts", { replace: true });
          } catch (e) {
            toast(e instanceof Error ? e.message : "Failed", "error");
          }
        }}>Delete alert</Button>
      </div>
    </Page>
  );
}

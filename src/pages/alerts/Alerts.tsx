import { useEffect, useState } from "react";
import { BellOff, CheckCheck } from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useToast } from "../../hooks/useToast";
import { refreshUnreadAlerts } from "../../hooks/useUnreadAlerts";
import { relativeTime } from "../../lib/format";
import type { Alert } from "../../types";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { ListGroup, ListRow } from "../../components/ui/ListRow";
import { Segmented } from "../../components/ui/Toggle";
import { EmptyState, ErrorState, ListSkeleton } from "../../components/ui/States";
import { AlertIcon, KIND_LABEL } from "./alertMeta";

type Filter = "all" | "unread" | "scam" | "family";
const MATCH: Record<Filter, (a: Alert) => boolean> = {
  all: () => true,
  unread: (a) => !a.read_at,
  scam: (a) => a.kind === "scam_warning",
  family: (a) => a.kind === "family_alert" || a.kind === "emergency" || a.kind === "circuit_breaker",
};

export default function Alerts() {
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const { data, error, loading, reload } = useAsync(() => backend.alerts.list(), []);
  useEffect(() => backend.alerts.subscribe(() => void reload()), [reload]);
  const unread = (data ?? []).filter((a) => !a.read_at).length;
  const list = (data ?? []).filter(MATCH[filter]);

  const markAll = async () => {
    try {
      await backend.alerts.markAllRead();
      await reload();
      void refreshUnreadAlerts();
      toast("All alerts marked as read");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed", "error");
    }
  };

  return (
    <Page>
      <PageHeader title="Alert Centre" subtitle={unread ? `${unread} unread` : "You're all caught up"}
        actions={unread > 0 && <Button size="sm" variant="ghost" icon={<CheckCheck className="size-4" />} onClick={markAll}>Mark all read</Button>} />
      <Segmented label="Filter alerts" value={filter} onChange={setFilter} options={[
        { value: "all", label: "All" }, { value: "unread", label: "Unread", count: unread }, { value: "scam", label: "Scams" }, { value: "family", label: "Family" },
      ]} />
      <div className="mt-5">
        {loading && !data ? <ListSkeleton rows={5} /> : error ? <ErrorState error={error} onRetry={reload} /> : list.length === 0 ? (
          <EmptyState icon={<BellOff className="size-7" />} title="No alerts here" body="Scam warnings, family alerts and approval requests will appear here." />
        ) : (
          <ListGroup>
            {list.map((a) => (
              <ListRow key={a.id} to={`/alerts/${a.id}`} unread={!a.read_at} leading={<AlertIcon alert={a} />} title={a.title} chevron={false}
                subtitle={<><span className="text-label text-primary">{KIND_LABEL[a.kind]}</span> · {relativeTime(a.created_at)}{a.sender_name ? ` · from ${a.sender_name}` : ""}</>}
                trailing={!a.read_at ? <span className="size-2.5 shrink-0 rounded-full bg-royal" aria-label="Unread" /> : undefined} />
            ))}
          </ListGroup>
        )}
      </div>
    </Page>
  );
}

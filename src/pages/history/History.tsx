import { useState } from "react";
import { FileDown, History as HistoryIcon } from "lucide-react";
import { SCAN_ICON, SCAN_LABEL } from "../../lib/scanMeta";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { buildReportHtml, exportReport } from "../../lib/report";
import { relativeTime } from "../../lib/format";
import type { RiskLevel, ScanKind } from "../../types";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ListGroup, ListRow, IconTile } from "../../components/ui/ListRow";
import { Segmented } from "../../components/ui/Toggle";
import { EmptyState, ErrorState, ListSkeleton } from "../../components/ui/States";
import { RiskBadge, RISK_META } from "../../components/Risk";

const GROUPS = {
  text: ["message", "link"],
  images: ["photo", "screenshot", "document"],
  media: ["audio", "video", "meeting"],
} as const satisfies Record<string, readonly ScanKind[]>;
type Filter = "all" | keyof typeof GROUPS;
const TONE: Record<RiskLevel, "error" | "warning" | "success" | "neutral"> = { high: "error", medium: "warning", low: "success", uncertain: "neutral" };

export default function History() {
  const { profile } = useAuth();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const [exporting, setExporting] = useState(false);
  const { data, error, loading, reload } = useAsync(() => backend.scans.list(200), []);
  const list = (data ?? []).filter((s) => filter === "all" || (GROUPS[filter] as readonly ScanKind[]).includes(s.scan_type));
  const counts = (["high", "medium", "low", "uncertain"] as RiskLevel[]).map((l) => ({ l, n: (data ?? []).filter((s) => s.risk_level === l).length }));

  const doExport = async () => {
    setExporting(true);
    try {
      await exportReport(buildReportHtml(list, profile?.full_name ?? ""));
      toast("Safety report ready");
    } catch (e) {
      toast(e instanceof Error && !/cancel/i.test(e.message) ? e.message : "Export cancelled", "info");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Page>
      <PageHeader title="History & Reports" subtitle="Every check you've run, with full explanations." back
        actions={list.length > 0 && <Button size="sm" variant="tonal" loading={exporting} icon={<FileDown className="size-4" />} onClick={doExport}>Export</Button>} />
      {data && data.length > 0 && (
        <Card className="mb-5 grid grid-cols-4 gap-2 p-4 text-center">
          {counts.map(({ l, n }) => (
            <div key={l}>
              <p className="font-mono text-[22px] font-semibold tabular" style={{ color: RISK_META[l].color }}>{n}</p>
              <p className="text-label-sm text-on-surface-variant">{RISK_META[l].label.replace(" risk", "")}</p>
            </div>
          ))}
        </Card>
      )}
      <Segmented label="Filter scans" value={filter} onChange={setFilter} options={[
        { value: "all", label: "All" }, { value: "text", label: "Texts & links" }, { value: "images", label: "Images" }, { value: "media", label: "Audio & video" },
      ]} />
      <div className="mt-5">
        {loading && !data ? <ListSkeleton rows={5} /> : error ? <ErrorState error={error} onRetry={reload} /> : list.length === 0 ? (
          <EmptyState icon={<HistoryIcon className="size-7" />} title="No scans yet" body="Results from ScamGuard, Photo Check, Link & QR Check, VoiceShield, the Deepfake Detector and Meeting Shield are kept here privately." />
        ) : (
          <ListGroup>
            {list.map((s) => {
              const I = SCAN_ICON[s.scan_type];
              return (
                <ListRow key={s.id} to={`/history/${s.id}`} chevron={false}
                  leading={<IconTile tone={TONE[s.risk_level]}><I className="size-5" /></IconTile>}
                  title={s.file_name || s.input_excerpt || s.result.summary}
                  subtitle={`${SCAN_LABEL[s.scan_type]} · ${relativeTime(s.created_at)}`}
                  trailing={<RiskBadge level={s.risk_level} />} />
              );
            })}
          </ListGroup>
        )}
      </div>
    </Page>
  );
}

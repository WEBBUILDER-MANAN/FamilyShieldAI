import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FileDown, FileSearch, Trash2 } from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { buildReportHtml, exportReport } from "../../lib/report";
import { fullDate } from "../../lib/format";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { AnalysisResultView } from "../../components/AnalysisResultView";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { SCAN_LABEL } from "../../lib/scanMeta";

export default function ScanDetail() {
  const { id = "" } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const { data: s, error, loading, reload } = useAsync(() => backend.scans.get(id), [id]);

  if (loading && !s) return <Page><PageHeader title="Scan report" back="/history" /><Skeleton className="h-72 rounded-lg" /></Page>;
  if (error) return <Page><PageHeader title="Scan report" back="/history" /><ErrorState error={error} onRetry={reload} /></Page>;
  if (!s) return <Page><PageHeader title="Scan report" back="/history" /><EmptyState icon={<FileSearch className="size-7" />} title="Report not found" body="It may have been deleted." /></Page>;

  return (
    <Page>
      <PageHeader title={`${SCAN_LABEL[s.scan_type]} scan`} subtitle={fullDate(s.created_at)} back="/history" />
      {(s.input_excerpt || s.file_name) && (
        <Card className="mb-4">
          <p className="text-label text-on-surface-variant">{s.scan_type === "message" ? "Message checked" : s.scan_type === "link" ? "Item checked" : s.file_name ?? "Text found"}</p>
          {s.input_excerpt && <p className="mt-1.5 line-clamp-6 whitespace-pre-wrap text-body text-on-surface-variant">{s.input_excerpt}</p>}
        </Card>
      )}
      <AnalysisResultView result={s.result} kind={s.scan_type} />
      <p className="mt-3 text-center font-mono text-[12px] text-outline">{s.model === "rules" ? "Checked with FamilyShield rules (no AI)" : `Analysed by ${s.model || "AI"}`}</p>
      <div className="mt-5 flex gap-3">
        <Button variant="ghost" full className="text-error" loading={busy === "del"} icon={<Trash2 className="size-4" />} onClick={async () => {
          if (!confirm("Delete this scan permanently?")) return;
          setBusy("del");
          try {
            await backend.scans.remove(s.id);
            toast("Scan deleted");
            navigate("/history", { replace: true });
          } catch (e) {
            toast(e instanceof Error ? e.message : "Failed", "error");
            setBusy(null);
          }
        }}>Delete</Button>
        <Button full loading={busy === "exp"} icon={<FileDown className="size-4" />} onClick={async () => {
          setBusy("exp");
          try {
            await exportReport(buildReportHtml([s], profile?.full_name ?? ""), `familyshield-${s.scan_type}-${s.created_at.slice(0, 10)}.html`);
          } catch { /* share cancelled */ } finally { setBusy(null); }
        }}>Export report</Button>
      </div>
    </Page>
  );
}

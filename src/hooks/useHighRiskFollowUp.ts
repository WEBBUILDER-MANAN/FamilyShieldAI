import { useState } from "react";
import { backend } from "../services";
import type { AnalysisOutcome, ScanKind } from "../types";
import { useAuth } from "./useAuth";
import { useToast } from "./useToast";
import { refreshUnreadAlerts } from "./useUnreadAlerts";

const KIND_LABEL: Record<ScanKind, string> = {
  message: "message", audio: "audio recording", video: "video", meeting: "meeting",
  photo: "photo", screenshot: "screenshot", document: "document", link: "link or payment request",
};

/** After a HIGH result: log a scam warning in the user's Alert Centre and offer to alert family. */
export function useHighRiskFollowUp(kind: ScanKind) {
  const { prefs } = useAuth();
  const toast = useToast();
  const [last, setLast] = useState<AnalysisOutcome | null>(null);
  const [alerting, setAlerting] = useState(false);

  const onResult = async (out: AnalysisOutcome) => {
    setLast(out);
    if (out.result.risk_level !== "high" || prefs?.notify_scam_alerts === false) return;
    try {
      await backend.alerts.createSelf({
        kind: "scam_warning", severity: "high",
        title: `High-risk ${KIND_LABEL[kind]} detected`,
        body: out.result.summary,
        relatedId: out.scan?.id,
      });
      void refreshUnreadAlerts();
    } catch {
      /* non-blocking */
    }
  };

  const alertFamily = async () => {
    if (!last) return;
    if (prefs?.share_high_risk_with_family === false) {
      toast("Sharing with family is turned off in Settings → Privacy.", "info");
      return;
    }
    setAlerting(true);
    try {
      const n = await backend.family.notify({
        kind: "scam_warning", severity: "high",
        title: `Possible scam ${KIND_LABEL[kind]} received`,
        body: `${last.result.summary} Please check in with them.`,
      });
      toast(n > 0 ? `Alert sent to ${n} family member${n === 1 ? "" : "s"}.` : "Add family members first to share alerts.", n > 0 ? "success" : "info");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not alert family", "error");
    } finally {
      setAlerting(false);
    }
  };

  return { onResult, alertFamily, alerting };
}

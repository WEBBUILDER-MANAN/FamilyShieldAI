import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Info, Lightbulb, Quote, ScrollText, Users } from "lucide-react";
import type { AnalysisResult, ScanKind, Indicator } from "../types";
import { RiskMeter, RISK_META } from "./Risk";
import { Badge } from "./ui/Badge";
import { Card } from "./ui/Card";
import { cn } from "../lib/cn";
import { t } from "../i18n";
import { ListenButton } from "./VoiceControls";
import { Languages } from "lucide-react";

const SEV_TONE = { low: "neutral", medium: "warning", high: "error" } as const;
const CATEGORY_LABEL: Record<string, string> = {
  impersonation: "Impersonation", digital_arrest_threat: "Digital arrest threat", urgency: "Urgency", payment_demand: "Payment demand",
  sensitive_info_request: "Sensitive info", suspicious_link: "Suspicious link", isolation_secrecy: "Secrecy", financial_manipulation: "Financial pressure",
  audio_artifact: "Audio artefact", visual_artifact: "Visual artefact", audio_visual_mismatch: "A/V mismatch", ai_generated: "Possibly AI-generated", image_editing: "Possible editing",
  fake_document: "Document warning sign", fake_payment_proof: "Payment proof warning", fake_job_offer: "Job offer warning",
  fake_customer_care: "Customer care warning", phishing: "Phishing", other: "Other",
};

function IndicatorList({ items }: { items: Indicator[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i, n) => (
        <li key={n} className="rounded-md bg-surface-low p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-title">{i.label}</p>
            <Badge tone={SEV_TONE[i.severity]}>{i.severity}</Badge>
          </div>
          <p className="mt-0.5 text-label-sm uppercase tracking-wide text-outline">{CATEGORY_LABEL[i.category] ?? i.category}</p>
          {i.evidence && (
            <p className="mt-2 flex gap-2 text-body text-on-surface-variant">
              <Quote className="mt-0.5 size-4 shrink-0 text-outline" strokeWidth={1.75} />
              <span className="italic">{i.evidence}</span>
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function AnalysisResultView({ result, kind, onAlertFamily, alertingFamily }: {
  result: AnalysisResult; kind: ScanKind; onAlertFamily?: () => void; alertingFamily?: boolean;
}) {
  const meta = RISK_META[result.risk_level];
  const [showTranscript, setShowTranscript] = useState(false);
  const manipLabel = kind === "video" || kind === "meeting" ? "Visual & audio inconsistencies"
    : kind === "photo" ? "Signs of AI generation, face swap or editing"
    : kind === "screenshot" ? "Signs the screenshot may be edited"
    : kind === "document" ? "Signs the document may be forged"
    : "Possible audio manipulation signs";
  const textOnly = kind === "message" || kind === "link";
  const readsImage = kind === "photo" || kind === "screenshot" || kind === "document";
  const noun = kind === "meeting" ? "call" : kind;

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <Card className="flex flex-col items-center text-center" style={{ background: `linear-gradient(180deg, ${meta.soft}66, #fff 60%)` }}>
        <RiskMeter level={result.risk_level} score={result.risk_score} />
        <div className="mt-3 flex items-center gap-2">
          <meta.Icon className="size-5" style={{ color: meta.color }} strokeWidth={2} />
          <h2 className="text-headline-md" style={{ color: meta.color }}>{meta.label}</h2>
        </div>
        <p className="mt-1 text-label text-on-surface-variant">{t("result.confidence")}: <span className="capitalize">{result.confidence}</span>
          {result.detected_language ? ` · Language: ${result.detected_language}` : ""}</p>
        <p className="mt-3 text-body-lg">{result.summary}</p>
        <ListenButton className="mt-3" text={[meta.label, result.summary, t("result.todo"), ...result.recommended_actions].join(". ")} />
        {result.risk_level === "high" && onAlertFamily && (
          <button onClick={onAlertFamily} disabled={alertingFamily}
            className="pressable mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-error px-5 text-label-lg text-white disabled:opacity-60">
            <Users className="size-4" /> {alertingFamily ? "Alerting…" : t("result.alertFamily")}
          </button>
        )}
      </Card>

      {result.translation && (
        <Card data-liquid="panel" className="glass">
          <h3 className="mb-2 flex items-center gap-2 text-title-lg"><Languages className="size-5 text-primary" strokeWidth={1.75} /> {t("result.translation")}</h3>
          <p className="whitespace-pre-wrap text-body-lg">{result.translation}</p>
          <ListenButton className="mt-3" text={result.translation} />
        </Card>
      )}

      <Card>
        <h3 className="mb-3 flex items-center gap-2 text-title-lg"><AlertTriangle className="size-5 text-warning" strokeWidth={1.75} /> {t("result.indicators")}</h3>
        {result.indicators.length ? <IndicatorList items={result.indicators} />
          : <p className="flex items-center gap-2 text-body text-on-surface-variant"><CheckCircle2 className="size-4 text-success" /> {t("result.noIndicators")}</p>}
      </Card>

      {!textOnly && (
        <Card>
          <h3 className="mb-1 flex items-center gap-2 text-title-lg"><Info className="size-5 text-primary" strokeWidth={1.75} /> {manipLabel}</h3>
          <p className="mb-3 text-body text-on-surface-variant">Observations only — these are not proof that the {noun} was faked{kind === "photo" ? " or AI-made" : ""}. The risk score is a likelihood, never a certainty.</p>
          {result.manipulation_indicators.length ? <IndicatorList items={result.manipulation_indicators} />
            : <p className="text-body text-on-surface-variant">No observable manipulation signs were reported.</p>}
        </Card>
      )}

      {!textOnly && (
        <Card className="p-0">
          <button onClick={() => setShowTranscript((v) => !v)} aria-expanded={showTranscript} className="flex w-full items-center gap-2 p-5 text-start">
            <ScrollText className="size-5 text-primary" strokeWidth={1.75} />
            <span className="flex-1 text-title-lg">{readsImage ? t("result.textFound") : t("result.transcript")}</span>
            <ChevronDown className={cn("size-5 transition-transform", showTranscript && "rotate-180")} />
          </button>
          {showTranscript && (
            <p className="whitespace-pre-wrap px-5 pb-5 text-body text-on-surface-variant">
              {result.transcript || (readsImage ? "No readable text was found." : "No clear speech could be transcribed from this file.")}
            </p>
          )}
        </Card>
      )}

      <Card>
        <h3 className="mb-2 text-title-lg">{t("result.why")}</h3>
        <p className="whitespace-pre-line text-body-lg text-on-surface-variant">{result.explanation}</p>
      </Card>

      <Card className="bg-primary-soft shadow-none">
        <h3 className="mb-3 flex items-center gap-2 text-title-lg text-primary"><Lightbulb className="size-5" strokeWidth={1.75} /> {t("result.todo")}</h3>
        <ol className="flex flex-col gap-2.5">
          {result.recommended_actions.map((a, i) => (
            <li key={i} className="flex gap-3 text-body-lg">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-container text-label text-white">{i + 1}</span>
              <span>{a}</span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="rounded-md border border-outline-variant/60 px-4 py-3">
        <h3 className="mb-1.5 text-label-lg text-on-surface-variant">{t("result.limits")}</h3>
        <ul className="list-disc space-y-1 ps-5 text-body text-on-surface-variant">
          {result.limitations.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CloudUpload, FileAudio, FileImage, FileText, FileVideo, RotateCcw, Sparkles, X, CheckCircle2, Loader2, CircleDashed, ShieldCheck } from "lucide-react";
import { backend, BackendError, type AnalysisStage } from "../services";
import type { MediaKind } from "../services/backend";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { useHighRiskFollowUp } from "../hooks/useHighRiskFollowUp";
import { MEDIA_TYPES, validateMediaFile } from "../lib/files";
import { fileSize } from "../lib/format";
import type { AnalysisOutcome } from "../types";
import { AnalysisResultView } from "./AnalysisResultView";
import { ConsentSheet } from "./ConsentSheet";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { InlineNotice } from "./ui/States";
import { cn } from "../lib/cn";

const STAGES: { id: AnalysisStage; label: string }[] = [
  { id: "uploading", label: "Uploading securely" },
  { id: "analysing", label: "AI is analysing" },
  { id: "saving", label: "Preparing your report" },
];

const CHOOSE: Record<MediaKind, string> = {
  audio: "Choose an audio file", video: "Choose a video", photo: "Choose a photo", screenshot: "Choose a screenshot", document: "Choose a PDF or photo of a document",
};
const ACTION: Record<MediaKind, string> = {
  audio: "Verify Audio", video: "Check Video", photo: "Check Photo", screenshot: "Check Screenshot", document: "Check Document",
};
const ICON = { audio: FileAudio, video: FileVideo, photo: FileImage, screenshot: FileImage, document: FileText } as const;

export function MediaAnalyzer({ kind, analysingHints, intro, initialFile }: {
  kind: MediaKind; analysingHints: string[]; intro: ReactNode;
  /** A file handed in from elsewhere (e.g. shared from another app); consent is still asked first. */
  initialFile?: File | null;
}) {
  const { prefs, setPrefs } = useAuth();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<File | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [stage, setStage] = useState<AnalysisStage | null>(null);
  const [hint, setHint] = useState(0);
  const [outcome, setOutcome] = useState<AnalysisOutcome | null>(null);
  const [error, setError] = useState<BackendError | Error | null>(null);
  const followUp = useHighRiskFollowUp(kind);
  const spec = MEDIA_TYPES[kind];
  const FileIcon = ICON[kind];
  const isPdf = file?.type === "application/pdf" || file?.name.toLowerCase().endsWith(".pdf");

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => {
    if (stage !== "analysing") return;
    const t = setInterval(() => setHint((h) => (h + 1) % analysingHints.length), 2600);
    return () => clearInterval(t);
  }, [stage, analysingHints.length]);

  useEffect(() => {
    if (!initialFile) return;
    if (!prefs?.media_consent_at) { pendingRef.current = initialFile; setConsentOpen(true); }
    else onFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const pick = () => {
    if (!prefs?.media_consent_at) setConsentOpen(true);
    else inputRef.current?.click();
  };

  const onFile = (f: File | undefined) => {
    if (!f) return;
    setOutcome(null);
    setError(null);
    const check = validateMediaFile(f, kind);
    if (!check.ok) {
      setFileError(check.error!);
      setFile(null);
      setUrl(null);
      return;
    }
    setFileError(null);
    setFile(f);
    setUrl(URL.createObjectURL(f));
  };

  const reset = () => {
    setFile(null);
    setUrl(null);
    setOutcome(null);
    setError(null);
    setFileError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const analyse = async () => {
    if (!file) return;
    setError(null);
    setHint(0);
    try {
      const out = await backend.scans.analyzeMedia(file, kind, setStage);
      setOutcome(out);
      await followUp.onResult(out);
      if (!out.saved) toast("Result shown but could not be saved to history.", "info");
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setStage(null);
    }
  };

  const busy = stage !== null;
  const stageIdx = stage ? STAGES.findIndex((s) => s.id === stage) : -1;

  return (
    <div className="flex flex-col gap-4">
      {!backend.aiAvailable && (
        <InlineNotice tone="warning" icon={<Sparkles className="size-4" />}>
          <strong>AI analysis is off in demo mode.</strong> You can preview files here, but results require the online FamilyShield service. We never show made-up results.
        </InlineNotice>
      )}

      {!file && !outcome && (
        <>
          <Card className="p-0">
            <button onClick={pick} className="pressable flex w-full flex-col items-center rounded-lg border-2 border-dashed border-outline-variant px-6 py-10 text-center hover:border-royal">
              <span className="relative mb-4 flex size-20 items-center justify-center">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-primary-tint" />
                <span className="relative flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <CloudUpload className="size-9" strokeWidth={1.5} />
                </span>
              </span>
              <span className="text-title-lg">{CHOOSE[kind]}</span>
              <span className="mt-1 text-body text-on-surface-variant">{spec.label} · up to 20 MB</span>
            </button>
          </Card>
          {fileError && <InlineNotice tone="error">{fileError}</InlineNotice>}
          {intro}
        </>
      )}

      <input ref={inputRef} type="file" accept={spec.accept} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

      {file && url && !outcome && (
        <Card>
          <div className="mb-4 flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-[14px] bg-primary-soft text-primary"><FileIcon className="size-5" strokeWidth={1.75} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-title">{file.name}</p>
              <p className="font-mono text-[13px] text-on-surface-variant">{fileSize(file.size)}</p>
            </div>
            {!busy && <button onClick={reset} aria-label="Remove file" className="pressable flex size-10 items-center justify-center rounded-full hover:bg-surface-container"><X className="size-5" /></button>}
          </div>
          {kind === "audio"
            ? <audio controls src={url} className="w-full" preload="metadata" />
            : kind === "video"
            ? <video controls src={url} className="max-h-72 w-full rounded-md bg-black" preload="metadata" playsInline />
            : isPdf
            ? <p className="rounded-md bg-surface-low px-4 py-6 text-center text-body text-on-surface-variant">PDF ready to check. The text and layout of its pages will be read.</p>
            : <img src={url} alt="Selected image preview" className="max-h-80 w-full rounded-md bg-surface-low object-contain" />}

          {busy ? (
            <div className="mt-5" role="status" aria-live="polite">
              <ol className="flex flex-col gap-2.5">
                {STAGES.map((s, i) => (
                  <li key={s.id} className={cn("flex items-center gap-3 text-body-lg", i > stageIdx && "text-outline")}>
                    {i < stageIdx ? <CheckCircle2 className="size-5 text-success" />
                      : i === stageIdx ? <Loader2 className="size-5 animate-spin text-primary" />
                      : <CircleDashed className="size-5" />}
                    {s.label}
                  </li>
                ))}
              </ol>
              {stage === "analysing" && <p className="mt-3 rounded-md bg-surface-low px-4 py-2.5 text-body text-on-surface-variant">{analysingHints[hint]}</p>}
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-container">
                <div className="h-full w-1/3 animate-[slide_1.4s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-royal to-teal" />
              </div>
              <p className="mt-2 text-label text-on-surface-variant">This can take up to a minute for longer files.</p>
            </div>
          ) : (
            <Button full size="lg" className="mt-5" icon={<Sparkles className="size-5" />} onClick={analyse} disabled={!backend.aiAvailable}>
              {ACTION[kind]}
            </Button>
          )}
          {!busy && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-label text-on-surface-variant">
              <ShieldCheck className="size-3.5 text-secondary" />
              {prefs?.retain_media ? "File will be kept in your private storage" : "File is deleted after analysis"}
            </p>
          )}
        </Card>
      )}

      {error && (
        <InlineNotice tone={(error as BackendError).code === "ai_unavailable" ? "warning" : "error"}>
          {error.message}
          {(error as BackendError).code === "unsupported_format" && <> <button className="font-semibold underline" onClick={reset}>Choose another file</button></>}
        </InlineNotice>
      )}

      {outcome && (
        <>
          <AnalysisResultView result={outcome.result} kind={kind} onAlertFamily={followUp.alertFamily} alertingFamily={followUp.alerting} />
          <div className="flex gap-3">
            <Button variant="secondary" full icon={<RotateCcw className="size-4" />} onClick={reset}>Check another</Button>
            {outcome.scan && <Link to={`/history/${outcome.scan.id}`} className="flex-1"><Button variant="tonal" full>Open report</Button></Link>}
          </div>
        </>
      )}

      <ConsentSheet open={consentOpen} kind={kind} onClose={() => setConsentOpen(false)}
        onAccept={async () => {
          try {
            const p = await backend.preferences.update({ media_consent_at: new Date().toISOString() });
            setPrefs(p);
            setConsentOpen(false);
            if (pendingRef.current) { onFile(pendingRef.current); pendingRef.current = null; }
            else setTimeout(() => inputRef.current?.click(), 50);
          } catch (e) {
            toast(e instanceof Error ? e.message : "Could not save consent", "error");
          }
        }} />
    </div>
  );
}

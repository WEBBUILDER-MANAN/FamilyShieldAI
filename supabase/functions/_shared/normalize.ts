// Pure validation/normalisation of Gemini output. No Deno APIs — unit-tested from the app (vitest).

export type RiskLevel = "low" | "medium" | "high" | "uncertain";
export type Confidence = "low" | "medium" | "high";
export type Severity = "low" | "medium" | "high";
export type ScanKind = "message" | "audio" | "video" | "meeting" | "photo" | "screenshot" | "document" | "link";

/** Kinds judged mostly on text: a high verdict may stand at low confidence, and there is no transcript of speech. */
const TEXT_KINDS: ScanKind[] = ["message", "link"];
/** Kinds where the AI judges whether the media itself is synthetic: never HIGH on low confidence. */
const AUTHENTICITY_KINDS: ScanKind[] = ["audio", "video", "meeting", "photo"];

export interface Indicator {
  label: string;
  category: string;
  evidence: string;
  severity: Severity;
}

export interface AnalysisResult {
  risk_level: RiskLevel;
  risk_score: number;
  confidence: Confidence;
  summary: string;
  indicators: Indicator[];
  manipulation_indicators: Indicator[];
  explanation: string;
  recommended_actions: string[];
  limitations: string[];
  transcript: string | null;
  detected_language: string | null;
  /** The content translated into the reader's language, when it was in another language. */
  translation?: string | null;
}

const LEVELS: RiskLevel[] = ["low", "medium", "high", "uncertain"];
const CONF: Confidence[] = ["low", "medium", "high"];
const SEV: Severity[] = ["low", "medium", "high"];

export const STANDARD_LIMITATIONS: Record<ScanKind, string[]> = {
  message: [
    "AI analysis can be wrong. Always verify through an official phone number or website you find yourself.",
  ],
  audio: [
    "This analysis cannot prove whether a voice is real or AI-generated. It looks at what is said and at observable audio artefacts.",
    "Stress, fear or urgency in a voice is not, by itself, evidence of fraud.",
  ],
  video: [
    "No tool can guarantee deepfake detection. Findings describe observable inconsistencies, not proof.",
    "Compression, poor lighting and low resolution can create artefacts in genuine videos.",
  ],
  photo: [
    "No tool can prove whether a photo is real, edited or AI-generated. Findings describe what can be seen, not proof.",
    "Compression, filters and screenshots of photos create artefacts in genuine pictures too.",
  ],
  screenshot: [
    "A screenshot can be edited perfectly. A payment is only real if it shows in your own bank or UPI app.",
    "AI analysis can be wrong. Verify through an official number or app you open yourself.",
  ],
  document: [
    "This check reads the document's content and visible features. It cannot verify stamps, signatures or registration numbers with any authority.",
    "AI analysis can be wrong. Confirm with the organisation using contact details you find yourself.",
  ],
  link: [
    "Website and payment checks use warning signs, public domain records and community reports. A clean result does not prove something is safe.",
  ],
  meeting: [
    "Live analysis looks at short segments of the shared meeting and can miss or misread things. It cannot prove who someone is.",
    "No tool can guarantee deepfake detection. Video calls are compressed, which also causes artefacts in genuine calls.",
  ],
};

export class InvalidModelOutput extends Error {}

const str = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

function pick<T extends string>(v: unknown, allowed: T[], fallback: T): T {
  const s = typeof v === "string" ? (v.toLowerCase() as T) : fallback;
  return allowed.includes(s) ? s : fallback;
}

function indicators(v: unknown): Indicator[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((i) => ({
      label: str(i?.label, 120),
      category: str(i?.category, 60) || "other",
      evidence: str(i?.evidence, 400),
      severity: pick(i?.severity, SEV, "medium"),
    }))
    .filter((i) => i.label.length > 0)
    .slice(0, 12);
}

const strings = (v: unknown, maxItems: number, maxLen: number): string[] =>
  Array.isArray(v) ? v.map((s) => str(s, maxLen)).filter(Boolean).slice(0, maxItems) : [];

export function levelForScore(score: number): Exclude<RiskLevel, "uncertain"> {
  if (score >= 70) return "high";
  if (score >= 35) return "medium";
  return "low";
}

/**
 * Validates model JSON and enforces the product's AI rules:
 *  - level and score must agree (score bands) unless the model says "uncertain";
 *  - a HIGH verdict needs at least one evidenced indicator, otherwise it becomes "uncertain";
 *  - low-confidence media verdicts can never be HIGH;
 *  - standard limitations are always appended.
 */
export function normalizeResult(raw: unknown, kind: ScanKind, opts: { priorEvidence?: boolean } = {}): AnalysisResult {
  if (!raw || typeof raw !== "object") throw new InvalidModelOutput("Model returned no JSON object");
  const r = raw as Record<string, unknown>;
  const summary = str(r.summary, 400);
  const explanation = str(r.explanation, 2000);
  if (!summary || !explanation) throw new InvalidModelOutput("Model output missing summary or explanation");

  let score = Math.round(Number(r.risk_score));
  if (!Number.isFinite(score)) throw new InvalidModelOutput("Model output missing risk_score");
  score = Math.min(100, Math.max(0, score));

  const confidence = pick(r.confidence, CONF, "low");
  const inds = indicators(r.indicators);
  const labels = new Set(inds.map((i) => i.label.toLowerCase()));
  const manip = TEXT_KINDS.includes(kind) ? [] : indicators(r.manipulation_indicators).filter((i) => !labels.has(i.label.toLowerCase()));
  let level = pick(r.risk_level, LEVELS, "uncertain");

  if (level !== "uncertain") level = levelForScore(score);
  // In a live meeting, evidence found in earlier segments still supports the overall verdict.
  const evidenced = [...inds, ...manip].some((i) => i.evidence.length > 0) || opts.priorEvidence === true;
  if (level === "high" && !evidenced) level = "uncertain";
  if (AUTHENTICITY_KINDS.includes(kind) && confidence === "low" && level === "high") level = "uncertain";
  if (level === "uncertain") score = Math.min(score, 69);

  const limitations = [...strings(r.limitations, 5, 300)];
  for (const l of STANDARD_LIMITATIONS[kind]) if (!limitations.includes(l)) limitations.push(l);

  const actions = strings(r.recommended_actions, 8, 240);
  if (actions.length === 0) {
    actions.push("If unsure, pause and talk to a trusted family member before acting.");
  }

  return {
    risk_level: level,
    risk_score: score,
    confidence,
    summary,
    indicators: inds,
    manipulation_indicators: manip,
    explanation,
    recommended_actions: actions,
    limitations,
    transcript: TEXT_KINDS.includes(kind) ? null : str(r.transcript, 8000) || null,
    detected_language: str(r.detected_language, 40) || null,
    translation: str(r.translation, 2500) || null,
  };
}

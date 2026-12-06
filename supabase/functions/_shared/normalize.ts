// Pure validation/normalisation of Gemini output. No Deno APIs — unit-tested from the app (vitest).

export type RiskLevel = "low" | "medium" | "high" | "uncertain";
export type Confidence = "low" | "medium" | "high";
export type Severity = "low" | "medium" | "high";
export type ScanKind = "message" | "audio" | "video";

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
export function normalizeResult(raw: unknown, kind: ScanKind): AnalysisResult {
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
  const manip = kind === "message" ? [] : indicators(r.manipulation_indicators);
  let level = pick(r.risk_level, LEVELS, "uncertain");

  if (level !== "uncertain") level = levelForScore(score);
  const evidenced = [...inds, ...manip].some((i) => i.evidence.length > 0);
  if (level === "high" && !evidenced) level = "uncertain";
  if (kind !== "message" && confidence === "low" && level === "high") level = "uncertain";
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
    transcript: kind === "message" ? null : str(r.transcript, 8000) || null,
    detected_language: str(r.detected_language, 40) || null,
  };
}

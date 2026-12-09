import { ShieldAlert, ShieldCheck, ShieldQuestion, Shield } from "lucide-react";
import type { RiskLevel } from "../types";
import { Badge, type Tone } from "./ui/Badge";
import { t } from "../i18n";

export const RISK_META: Record<RiskLevel, { label: string; tone: Tone; color: string; soft: string; Icon: typeof Shield }> = {
  low: { get label() { return t("risk.low"); }, tone: "success", color: "#0F766E", soft: "#CCFBF1", Icon: ShieldCheck },
  medium: { get label() { return t("risk.medium"); }, tone: "warning", color: "#B45309", soft: "#FEF3C7", Icon: Shield },
  high: { get label() { return t("risk.high"); }, tone: "error", color: "#BA1A1A", soft: "#FFDAD6", Icon: ShieldAlert },
  uncertain: { get label() { return t("risk.uncertain"); }, tone: "neutral", color: "#444653", soft: "#EFEEEB", Icon: ShieldQuestion },
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  const m = RISK_META[level];
  return <Badge tone={m.tone} icon={<m.Icon className="size-3.5" strokeWidth={2} />}>{m.label}</Badge>;
}

export function RiskMeter({ level, score, size = 132 }: { level: RiskLevel; score: number; size?: number }) {
  const m = RISK_META[level];
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const pct = level === "uncertain" ? 0.5 : score / 100;
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${m.label}, score ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={m.soft} strokeWidth={10} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={m.color} strokeWidth={10} strokeLinecap="round"
          strokeDasharray={level === "uncertain" ? "6 10" : `${c * pct} ${c}`}
          style={{ transition: "stroke-dasharray 900ms cubic-bezier(0.22,1,0.36,1)" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {level === "uncertain"
          ? <m.Icon className="size-9" style={{ color: m.color }} strokeWidth={1.5} />
          : <span className="font-mono text-[32px] font-semibold leading-none tabular" style={{ color: m.color }}>{score}</span>}
        <span className="mt-1 text-label-sm text-on-surface-variant">{level === "uncertain" ? "Not enough evidence" : t("risk.score")}</span>
      </div>
    </div>
  );
}

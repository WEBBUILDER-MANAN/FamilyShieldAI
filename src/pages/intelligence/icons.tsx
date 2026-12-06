import { HeartHandshake, Landmark, ShieldCheck, Siren, VenetianMask, AudioLines } from "lucide-react";
import type { Article } from "../../content/safety";

export const ARTICLE_ICON: Record<Article["icon"], typeof Landmark> = {
  landmark: Landmark, masks: VenetianMask, shield: ShieldCheck, siren: Siren, voice: AudioLines, heart: HeartHandshake,
};
export const CATEGORY_TONE: Record<Article["category"], string> = {
  "Scam explainer": "bg-error-container text-error",
  Tactics: "bg-warning-container text-warning",
  "Stay safe": "bg-secondary-soft text-secondary",
  "Report fraud": "bg-primary-soft text-primary",
};

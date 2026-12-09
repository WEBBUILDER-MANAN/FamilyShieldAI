import { t } from "../i18n";
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
export const formatINR = (n: number) => inr.format(n);

export function relativeTime(iso: string, now = Date.now()): string {
  const d = new Date(iso);
  const diff = Math.round((now - d.getTime()) / 1000);
  if (diff < 45) return "Just now";
  if (diff < 3600) return `${Math.round(diff / 60)} min${Math.round(diff / 60) === 1 ? "" : "s"} ago`;
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const today = new Date(now);
  if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
  const y = new Date(now - 86400000);
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" }) + `, ${time}`;
}

export const fullDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

export function initials(name: string): string {
  const parts = name.replace(/\([^)]*\)/g, " ").replace(/[^\p{L}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return t("greet.morning");
  if (h < 17) return t("greet.afternoon");
  return t("greet.evening");
}

export const fileSize = (bytes: number) =>
  bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;

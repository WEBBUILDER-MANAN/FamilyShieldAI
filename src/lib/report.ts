import { Capacitor } from "@capacitor/core";
import type { ScanRecord } from "../types";
import { fullDate } from "./format";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const LEVEL_COLOR = { low: "#0F766E", medium: "#B45309", high: "#BA1A1A", uncertain: "#444653" } as const;
const TYPE = {
  message: "ScamGuard AI — message", audio: "VoiceShield — audio", video: "Deepfake Detector — video", meeting: "Meeting Shield — live meeting",
  photo: "Photo Check — photo", screenshot: "Photo Check — screenshot", document: "Photo Check — document", link: "Link & QR Check",
} as const;

export function buildReportHtml(scans: ScanRecord[], ownerName: string): string {
  const items = scans.map((s) => {
    const r = s.result;
    const list = (xs: string[]) => xs.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "<p>None</p>";
    const inds = [...r.indicators, ...r.manipulation_indicators];
    return `<section>
<h2>${TYPE[s.scan_type]} <span style="color:${LEVEL_COLOR[s.risk_level]}">· ${s.risk_level.toUpperCase()} (${s.risk_score}/100)</span></h2>
<p class="meta">${esc(fullDate(s.created_at))}${s.file_name ? " · " + esc(s.file_name) : ""} · Confidence: ${r.confidence} · Model: ${esc(s.model || "n/a")}</p>
${s.input_excerpt ? `<blockquote>${esc(s.input_excerpt)}</blockquote>` : ""}
<p><strong>Summary:</strong> ${esc(r.summary)}</p>
<h3>Indicators</h3>${inds.length ? `<ul>${inds.map((i) => `<li><strong>${esc(i.label)}</strong> (${i.severity})${i.evidence ? ` — “${esc(i.evidence)}”` : ""}</li>`).join("")}</ul>` : "<p>None detected</p>"}
<h3>Explanation</h3><p>${esc(r.explanation)}</p>
<h3>Recommended actions</h3>${list(r.recommended_actions)}
<h3>Limitations</h3>${list(r.limitations)}
</section>`;
  }).join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><title>FamilyShield AI safety report</title>
<style>body{font-family:Inter,system-ui,sans-serif;color:#1A1C1A;max-width:760px;margin:32px auto;padding:0 20px;line-height:1.5}
h1{color:#00288E;margin-bottom:4px}h2{font-size:18px;margin:0}h3{font-size:14px;margin:16px 0 4px;color:#444653}
section{border:1px solid #E3E2E0;border-radius:16px;padding:20px;margin:20px 0}.meta{color:#757684;font-size:13px}
blockquote{background:#F4F3F1;border-radius:12px;margin:12px 0;padding:12px 16px;white-space:pre-wrap}
footer{color:#757684;font-size:12px;border-top:1px solid #E3E2E0;padding-top:12px}</style></head><body>
<h1>FamilyShield AI — Safety report</h1>
<p class="meta">Prepared for ${esc(ownerName || "FamilyShield user")} · Generated ${esc(fullDate(new Date().toISOString()))} · ${scans.length} scan${scans.length === 1 ? "" : "s"}</p>
<p>To report cyber fraud in India call <strong>1930</strong> or visit <strong>cybercrime.gov.in</strong>. Attach this report and any screenshots.</p>
${items}
<footer>AI-assisted analysis can be wrong and is not legal or forensic evidence. FamilyShield AI does not connect to banks or block payments.</footer>
</body></html>`;
}

/** Saves and opens the Android share sheet on device; downloads the file in a browser. */
export async function exportReport(html: string, fileName = `familyshield-report-${new Date().toISOString().slice(0, 10)}.html`) {
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const written = await Filesystem.writeFile({ path: fileName, data: html, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: "FamilyShield AI safety report", files: [written.uri], dialogTitle: "Share safety report" });
    return;
  }
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

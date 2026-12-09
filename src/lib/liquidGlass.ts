/**
 * Liquid glass refraction for elements marked with `data-liquid` ("bar" | "lens" | "button" | "panel" | "dark").
 *
 * For every such element we draw a displacement map on a canvas: clear in the middle, and towards the rim
 * the backdrop is pulled inwards along the edge normal, as a curved glass edge bends light. The map feeds an
 * SVG filter used as the element's `backdrop-filter`, with a slight split between the red, green and blue
 * channels at the rim (the colour fringe of real glass).
 *
 * Only Chromium (Chrome, Edge, Android WebView) renders SVG backdrop filters; everywhere else, and when the
 * user asks for reduced transparency, the CSS `glass` utilities' frosted blur is used unchanged.
 * Framework-free so the static landing page can use it too.
 */

type Kind = "bar" | "lens" | "button" | "panel" | "dark";
interface Preset { bezel: number; scale: number; blur: number; fringe: number; saturate: number }

const PRESETS: Record<Kind, Preset> = {
  bar: { bezel: 26, scale: 52, blur: 2.5, fringe: 3.5, saturate: 1.9 },
  lens: { bezel: 20, scale: 16, blur: 0.5, fringe: 1.5, saturate: 1.3 },
  button: { bezel: 22, scale: 40, blur: 1.5, fringe: 3, saturate: 1.8 },
  panel: { bezel: 24, scale: 44, blur: 14, fringe: 2.5, saturate: 1.6 },
  dark: { bezel: 22, scale: 40, blur: 6, fringe: 3, saturate: 1.5 },
};

const SVG_NS = "http://www.w3.org/2000/svg";
let defs: SVGDefsElement | null = null;
let counter = 0;
const tracked = new Map<HTMLElement, { id: string; filter: SVGFilterElement; key: string }>();
let resizeObserver: ResizeObserver | null = null;

export function liquidGlassSupported(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-transparency: reduce)").matches) return false;
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
  const chromium = brands ? brands.some((b) => /Chromium|Chrome/i.test(b.brand)) : /\b(Chrome|Chromium)\/\d+/.test(navigator.userAgent) && !/Firefox|FxiOS|CriOS/.test(navigator.userAgent);
  return chromium && typeof CSS !== "undefined" && CSS.supports("backdrop-filter", "url(#a)");
}

/** Signed distance from point (px, py) to a rounded rectangle centred at the origin (negative inside). */
function sdRoundRect(px: number, py: number, hw: number, hh: number, r: number): number {
  const qx = Math.abs(px) - (hw - r);
  const qy = Math.abs(py) - (hh - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

/** Displacement map: R/G = 128 ± inward pull, strongest at the rim and fading smoothly to zero at the bezel. */
export function displacementMap(w: number, h: number, radius: number, bezel: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw, hh);
  const bz = Math.max(1, Math.min(bezel, hw, hh));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hw;
      const py = y + 0.5 - hh;
      const d = -sdRoundRect(px, py, hw, hh, r); // distance inside the edge
      let dx = 0;
      let dy = 0;
      if (d > 0 && d < bz) {
        const t = 1 - d / bz; // 1 at the rim, 0 at the inner edge of the bezel
        const mag = t * t * (1.6 - 0.6 * t); // convex profile: bends hardest right at the rim
        const gx = sdRoundRect(px + 0.5, py, hw, hh, r) - sdRoundRect(px - 0.5, py, hw, hh, r);
        const gy = sdRoundRect(px, py + 0.5, hw, hh, r) - sdRoundRect(px, py - 0.5, hw, hh, r);
        const len = Math.hypot(gx, gy) || 1;
        dx = -(gx / len) * mag; // sample from further inside: the rim magnifies what is under it
        dy = -(gy / len) * mag;
      }
      const i = (y * w + x) * 4;
      img.data[i] = Math.round(128 + dx * 127);
      img.data[i + 1] = Math.round(128 + dy * 127);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent?.appendChild(node);
  return node;
}

function ensureDefs(): SVGDefsElement {
  if (defs?.isConnected) return defs;
  const svg = el("svg", { width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  defs = el("defs", {}, svg);
  document.body.appendChild(svg);
  return defs;
}

function buildFilter(filter: SVGFilterElement, w: number, h: number, map: string, p: Preset) {
  filter.replaceChildren();
  let src = "SourceGraphic";
  if (p.blur > 0) { el("feGaussianBlur", { in: src, stdDeviation: p.blur, result: "blur" }, filter); src = "blur"; }
  el("feColorMatrix", { in: src, type: "saturate", values: p.saturate, result: "sat" }, filter);
  el("feImage", { href: map, x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "map" }, filter);
  const channels = [
    ["r", "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["g", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["b", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"],
  ] as const;
  channels.forEach(([c, m], i) => {
    el("feDisplacementMap", { in: "sat", in2: "map", scale: p.scale + i * p.fringe, xChannelSelector: "R", yChannelSelector: "G", result: `d${c}` }, filter);
    el("feColorMatrix", { in: `d${c}`, type: "matrix", values: m, result: c }, filter);
  });
  el("feBlend", { in: "r", in2: "g", mode: "screen", result: "rg" }, filter);
  el("feBlend", { in: "rg", in2: "b", mode: "screen" }, filter);
}

function radiusOf(node: HTMLElement, w: number, h: number): number {
  const r = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
  return Math.min(r, w / 2, h / 2);
}

function update(node: HTMLElement) {
  const entry = tracked.get(node);
  if (!entry) return;
  const w = Math.round(node.offsetWidth);
  const h = Math.round(node.offsetHeight);
  if (w < 4 || h < 4) return;
  const kind = (node.dataset.liquid as Kind) in PRESETS ? (node.dataset.liquid as Kind) : "bar";
  const p = PRESETS[kind];
  const radius = radiusOf(node, w, h);
  const key = `${w}x${h}r${radius}${kind}`;
  if (key === entry.key) return;
  entry.key = key;
  buildFilter(entry.filter, w, h, displacementMap(w, h, radius, p.bezel), p);
  const value = `url(#${entry.id})`;
  node.style.setProperty("backdrop-filter", value);
  node.style.setProperty("-webkit-backdrop-filter", value);
  node.classList.add("lg-refract");
}

function attach(node: HTMLElement) {
  if (tracked.has(node)) return;
  const id = `lg-${++counter}`;
  const filter = el("filter", { id, x: 0, y: 0, width: 1, height: 1, "color-interpolation-filters": "sRGB" }, ensureDefs());
  tracked.set(node, { id, filter, key: "" });
  resizeObserver?.observe(node);
  update(node);
}

function detach(node: HTMLElement) {
  const entry = tracked.get(node);
  if (!entry) return;
  entry.filter.remove();
  resizeObserver?.unobserve(node);
  tracked.delete(node);
}

function scan(root: ParentNode) {
  if (root instanceof HTMLElement && root.dataset.liquid !== undefined) attach(root);
  root.querySelectorAll?.<HTMLElement>("[data-liquid]").forEach(attach);
}

/* ---------------------------------------------------------------------------------------------
 * Light: the specular highlight and rim of every glass surface follow a light direction kept in the
 * CSS variables --lg-lx / --lg-ly (-1..1). On phones it follows how the device is tilted (Android needs
 * no permission for this; on iPhone we never ask and simply keep a fixed light), with a mouse it
 * follows the pointer. Pressing glass lights it up under the finger (--lg-px/--lg-py/--lg-glow).
 * Works in every browser; refraction above is Chromium-only.
 * ------------------------------------------------------------------------------------------- */
const REST = { x: -0.55, y: -0.85 };
let lightStarted = false;

function startLight() {
  if (lightStarted || typeof window === "undefined") return;
  lightStarted = true;
  const root = document.documentElement;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const target = { ...REST };
  const cur = { ...REST };
  let frame = 0;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const tick = () => {
    cur.x += (target.x - cur.x) * 0.12;
    cur.y += (target.y - cur.y) * 0.12;
    root.style.setProperty("--lg-lx", cur.x.toFixed(3));
    root.style.setProperty("--lg-ly", cur.y.toFixed(3));
    frame = Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.004 ? requestAnimationFrame(tick) : 0;
  };
  const aim = (x: number, y: number) => {
    if (reduce?.matches) return;
    target.x = clamp(x);
    target.y = clamp(y);
    if (!frame) frame = requestAnimationFrame(tick);
  };

  // Tilt (Android and other phones that allow it without asking).
  // iPhone/iPad Safari only gives tilt after a permission prompt, so there the light stays put.
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios && "DeviceOrientationEvent" in window) {
    window.addEventListener("deviceorientation", (e) => {
      if (e.gamma == null || e.beta == null) return;
      aim(REST.x + e.gamma / 40, REST.y + (e.beta - 50) / 55);
    }, { passive: true });
  }
  // Mouse: light comes from where the pointer is.
  if (window.matchMedia?.("(pointer: fine)").matches) {
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      aim((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1.4);
    }, { passive: true });
  }

  // Touch glow: light up the glass under the finger.
  const glowOn = (e: PointerEvent) => {
    const node = (e.target as Element | null)?.closest?.<HTMLElement>("[data-liquid], .glass, .glass-dark, .glass-strong");
    if (!node) return;
    const r = node.getBoundingClientRect();
    node.style.setProperty("--lg-px", `${e.clientX - r.left}px`);
    node.style.setProperty("--lg-py", `${e.clientY - r.top}px`);
    node.style.setProperty("--lg-glow", "1");
    const off = () => {
      node.style.setProperty("--lg-glow", "0");
      window.removeEventListener("pointerup", off);
      window.removeEventListener("pointercancel", off);
    };
    window.addEventListener("pointerup", off);
    window.addEventListener("pointercancel", off);
  };
  document.addEventListener("pointerdown", glowOn, { passive: true });
}

/** Starts watching the page for `data-liquid` elements. Safe to call more than once; no-op where unsupported. */
export function initLiquidGlass(): boolean {
  startLight();
  if (resizeObserver || !liquidGlassSupported()) return !!resizeObserver;
  document.documentElement.classList.add("liquid-glass");
  let pending = new Set<HTMLElement>();
  let frame = 0;
  resizeObserver = new ResizeObserver((entries) => {
    entries.forEach((e) => pending.add(e.target as HTMLElement));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => { const batch = pending; pending = new Set(); batch.forEach(update); });
  });
  scan(document.body);
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "attributes") {
        const t = r.target as HTMLElement;
        if (t.dataset.liquid === undefined) detach(t); else { const e = tracked.get(t); if (e) { e.key = ""; update(t); } else attach(t); }
        continue;
      }
      r.addedNodes.forEach((n) => n instanceof HTMLElement && scan(n));
      r.removedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return;
        for (const t of [...tracked.keys()]) if (!t.isConnected && (n === t || n.contains(t))) detach(t);
      });
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-liquid"] });
  return true;
}

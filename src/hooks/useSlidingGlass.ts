import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

const DRAG_START_PX = 6;
const KEYS = ["x", "w", "l"] as const; // position, width, lift

/**
 * Liquid-glass sliding selector. A pill springs between the `[data-slide]` children of a positioned
 * container and stretches with its speed. Press to lift it into a clear lens, drag it, and let go to
 * choose the item underneath. Mouse hover previews; taps and keyboard keep their normal behaviour.
 */
export function useSlidingGlass<T extends HTMLElement>(active: number, onSelect: (i: number) => void, rest: string) {
  const ref = useRef<T>(null);
  const pillRef = useRef<HTMLElement | null>(null);
  const [under, setUnder] = useState<number | null>(null);
  const m = useRef({
    s: { x: 0, w: 0, l: 0 }, v: { x: 0, w: 0, l: 0 }, t: { x: 0, w: 0, l: 0 },
    raf: 0, shown: false, hover: -1, suppress: false,
    drag: null as null | { id: number; start: number; moved: boolean },
  }).current;

  const items = () => [...(ref.current?.querySelectorAll<HTMLElement>("[data-slide]") ?? [])];
  const nearest = (x: number) => {
    const d = items().map((el) => Math.abs(el.offsetLeft + el.offsetWidth / 2 - x));
    return d.indexOf(Math.min(...d));
  };

  const tick = () => {
    const pill = pillRef.current;
    const first = items()[0];
    m.raf = 0;
    if (!pill || !first) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dragging = !!m.drag?.moved;
    let moving = false;
    for (const k of KEYS) {
      if (still) { m.s[k] = m.t[k]; m.v[k] = 0; continue; }
      m.v[k] = (m.v[k] + (m.t[k] - m.s[k]) * (dragging ? 0.24 : 0.14)) * (dragging ? 0.58 : 0.72);
      m.s[k] += m.v[k];
      const eps = k === "l" ? 0.002 : 0.2;
      if (Math.abs(m.v[k]) > eps || Math.abs(m.t[k] - m.s[k]) > eps) moving = true;
      else m.s[k] = m.t[k];
    }
    const stretch = Math.min(Math.abs(m.v.x) * 0.018, 0.28);
    pill.style.width = `${m.s.w}px`;
    pill.style.height = `${first.offsetHeight}px`;
    pill.style.transform = `translate(${m.s.x}px, ${first.offsetTop}px) scale(${1 + m.s.l * 0.12 + stretch}, ${1 + m.s.l * 0.2 - stretch * 0.45})`;
    if (dragging) setUnder(nearest(m.s.x + m.s.w / 2));
    if (moving) m.raf = requestAnimationFrame(tick);
  };
  const run = () => { m.raf ||= requestAnimationFrame(tick); };

  const aim = () => {
    const pill = pillRef.current;
    if (!pill || m.drag?.moved) return;
    const el = items()[m.hover >= 0 ? m.hover : active];
    if (!el || !el.offsetWidth) { pill.style.opacity = "0"; m.shown = false; return; }
    m.t.x = el.offsetLeft;
    m.t.w = el.offsetWidth;
    if (!m.shown) { m.s.x = m.t.x; m.s.w = m.t.w; m.shown = true; }
    pill.style.opacity = "1";
    run();
  };
  const aimRef = useRef(aim);
  useLayoutEffect(() => { aimRef.current = aim; aim(); });

  useEffect(() => {
    const observer = new ResizeObserver(() => { m.shown = false; aimRef.current(); });
    if (ref.current) observer.observe(ref.current);
    return () => { observer.disconnect(); cancelAnimationFrame(m.raf); m.raf = 0; };
  }, [m]);

  const lift = (on: boolean) => {
    m.t.l = on ? 1 : 0;
    const pill = pillRef.current;
    if (pill) {
      rest.split(" ").forEach((c) => pill.classList.toggle(c, !on));
      pill.classList.toggle("glass-clear", on);
    }
    run();
  };
  const indexOf = (target: EventTarget) => items().findIndex((el) => el.contains(target as Node));

  const finish = (e: PointerEvent<T>, cancelled: boolean) => {
    const d = m.drag;
    if (!d || d.id !== e.pointerId) return;
    m.drag = null;
    if (d.moved || cancelled) m.hover = -1;
    lift(false);
    setUnder(null);
    if (d.moved) {
      m.suppress = true;
      window.setTimeout(() => { m.suppress = false; }, 0);
      const i = nearest(m.t.x + m.t.w / 2);
      if (!cancelled && i !== active) onSelect(i);
    }
    aim();
  };

  const handlers = {
    onPointerDown: (e: PointerEvent<T>) => {
      const i = indexOf(e.target);
      if (i < 0 || e.button !== 0) return;
      m.drag = { id: e.pointerId, start: e.clientX, moved: false };
      m.hover = i;
      aim();
      lift(true);
    },
    onPointerMove: (e: PointerEvent<T>) => {
      const d = m.drag;
      if (!d) { if (e.pointerType === "mouse") { m.hover = indexOf(e.target); aim(); } return; }
      if (!d.moved && Math.abs(e.clientX - d.start) < DRAG_START_PX) return;
      if (!d.moved) { d.moved = true; ref.current?.setPointerCapture(d.id); }
      const all = items();
      const min = Math.min(...all.map((el) => el.offsetLeft));
      const max = Math.max(...all.map((el) => el.offsetLeft)) + all[0].offsetWidth - m.t.w;
      let x = e.clientX - (ref.current?.getBoundingClientRect().left ?? 0) - m.t.w / 2;
      if (x < min) x = min + (x - min) * 0.2; // rubber band past the ends
      if (x > max) x = max + (x - max) * 0.2;
      m.t.x = x;
      if (pillRef.current) pillRef.current.style.opacity = "1";
      run();
    },
    onPointerUp: (e: PointerEvent<T>) => finish(e, false),
    onPointerCancel: (e: PointerEvent<T>) => finish(e, true),
    onPointerLeave: () => { if (!m.drag?.moved) { m.drag = null; m.hover = -1; lift(false); aim(); } },
    onClickCapture: (e: MouseEvent<T>) => { if (m.suppress) { e.preventDefault(); e.stopPropagation(); } m.hover = -1; },
  };

  return { ref, pillRef, handlers, under };
}

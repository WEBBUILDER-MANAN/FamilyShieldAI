import { useLayoutEffect, useRef, useState, type ComponentType, type PointerEvent as ReactPointerEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { cn } from "../../lib/cn";
import { CountBadge } from "../ui/Badge";

export interface GlassTab {
  to: string;
  label: string;
  Icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number;
}

const DRAG_START_PX = 8;
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const isActive = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

/**
 * iOS-style floating tab bar made of liquid glass: the tabs sit in one refracting glass capsule and the
 * main action has its own glass button beside it. The selected tab is marked by a tinted pill that glides
 * with a squash-and-stretch. Press and slide along the bar to drag a clear magnifying lens over the tabs;
 * let go to open the tab under your finger. Taps and keyboard use ordinary links.
 */
export function GlassTabBar({ tabs, action }: { tabs: GlassTab[]; action?: GlassTab }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const active = tabs.findIndex((t) => isActive(pathname, t.to));

  const listRef = useRef<HTMLUListElement>(null);
  const tintRef = useRef<HTMLSpanElement>(null);
  const prevActive = useRef(active);
  const drag = useRef<{ startX: number; dragging: boolean; pointerId: number } | null>(null);
  const suppressClick = useRef(false);
  const [dragPos, setDragPos] = useState<{ x: number; w: number } | null>(null);
  const [pressed, setPressed] = useState<number | null>(null);

  useLayoutEffect(() => {
    const from = prevActive.current;
    prevActive.current = active;
    if (from === active || from < 0 || active < 0 || !tintRef.current?.animate || reducedMotion()) return;
    tintRef.current.animate(
      [
        { transform: "scale(1, 1)" },
        { transform: "scale(1.38, 0.82)", offset: 0.32 },
        { transform: "scale(0.93, 1.07)", offset: 0.68 },
        { transform: "scale(1, 1)" },
      ],
      { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [active]);

  const slotWidth = () => (listRef.current?.clientWidth ?? 0) / tabs.length;
  const localX = (e: ReactPointerEvent) => e.clientX - (listRef.current?.getBoundingClientRect().left ?? 0);
  const indexAt = (x: number, w: number) => Math.max(0, Math.min(tabs.length - 1, Math.floor(x / Math.max(1, w))));

  const onPointerDown = (e: ReactPointerEvent<HTMLUListElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { startX: e.clientX, dragging: false, pointerId: e.pointerId };
    setPressed(indexAt(localX(e), slotWidth()));
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.dragging && Math.abs(e.clientX - d.startX) > DRAG_START_PX) {
      d.dragging = true;
      listRef.current?.setPointerCapture(d.pointerId);
    }
    if (d.dragging) setDragPos({ x: localX(e), w: slotWidth() });
  };
  const endPointer = (e: ReactPointerEvent<HTMLUListElement>, cancelled = false) => {
    const d = drag.current;
    drag.current = null;
    setPressed(null);
    if (!d?.dragging) return;
    setDragPos(null);
    suppressClick.current = true;
    window.setTimeout(() => { suppressClick.current = false; }, 0);
    if (cancelled) return;
    const target = tabs[indexAt(localX(e), slotWidth())];
    if (target && target.to !== tabs[active]?.to) navigate(target.to);
  };

  const w = dragPos?.w ?? 0;
  const dragging = dragPos !== null && w > 0;
  const lit = dragging ? indexAt(dragPos.x, w) : active;
  const width = { width: `${100 / tabs.length}%` };
  const restTransform = `translateX(${Math.max(active, 0) * 100}%)`;
  const lensIndex = pressed ?? active;
  const lensTransform = dragging
    ? `translateX(${Math.max(0, Math.min(dragPos.x - w / 2, w * (tabs.length - 1)))}px)`
    : `translateX(${Math.max(lensIndex, 0) * 100}%)`;
  const lensOn = dragging || pressed !== null;

  return (
    <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(env(safe-area-inset-bottom),10px)]">
      <div className="mx-auto flex max-w-md animate-glass-in items-center gap-2.5">
        <div data-liquid="bar" className="glass pointer-events-auto relative min-w-0 flex-1 rounded-full p-1">
          <ul
            ref={listRef}
            className="relative flex touch-pan-y select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endPointer(e)}
            onPointerCancel={(e) => endPointer(e, true)}
            onClickCapture={(e) => { if (suppressClick.current) { e.preventDefault(); e.stopPropagation(); } }}
          >
            {/* Tinted pill under the selected tab */}
            <li aria-hidden className={cn("pointer-events-none absolute inset-y-0 left-0 transition-[transform,opacity] duration-500 ease-[var(--ease-spring)]", (active < 0 || dragging) && "opacity-0")}
              style={{ ...width, transform: restTransform }}>
              <span ref={tintRef} className="glass-tint block h-full w-full rounded-full" />
            </li>

            {tabs.map(({ to, label, Icon, badge }, i) => (
              <li key={to} className="relative flex-1">
                <NavLink to={to} draggable={false}
                  className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-full outline-offset-[-2px] [-webkit-tap-highlight-color:transparent]">
                  <span className={cn("relative flex h-7 w-11 items-center justify-center transition-transform duration-300 ease-[var(--ease-spring)]", lensOn && i === (dragging ? lit : lensIndex) && "scale-[1.28]")}>
                    <Icon className={cn("size-[22px] transition-colors duration-300", i === lit ? "text-primary" : "text-on-surface")} strokeWidth={i === lit ? 2.2 : 1.8} />
                    {badge !== undefined && <CountBadge count={badge} />}
                  </span>
                  <span className={cn("text-label-sm transition-colors duration-300", i === lit ? "font-semibold text-primary" : "text-on-surface")}>{label}</span>
                </NavLink>
              </li>
            ))}

            {/* Clear magnifying lens that rides over the tabs while you press or drag */}
            <li aria-hidden className={cn("pointer-events-none absolute inset-y-0 left-0 z-10", !dragging && "transition-transform duration-500 ease-[var(--ease-spring)]")}
              style={{ ...width, transform: lensTransform }}>
              <span
                className={cn("glass-clear block h-full w-full rounded-full transition-[scale,opacity] duration-300 ease-[var(--ease-spring)]",
                  lensOn ? "scale-x-[1.18] scale-y-[1.06] opacity-100" : "scale-90 opacity-0")} />
            </li>
          </ul>
        </div>

        {action && (
          <NavLink to={action.to} aria-label={action.label} data-liquid="button"
            className={({ isActive: on }) => cn("glass pointer-events-auto relative flex size-[66px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full transition-transform duration-300 ease-[var(--ease-spring)] active:scale-110 [-webkit-tap-highlight-color:transparent]",
              on ? "text-primary" : "text-on-surface")}>
            {({ isActive: on }) => (
              <>
                {on && <span aria-hidden className="glass-tint absolute inset-1 rounded-full" />}
                <action.Icon className="relative size-[24px]" strokeWidth={on ? 2.2 : 1.8} />
                <span className={cn("relative text-label-sm", on && "font-semibold")}>{action.label}</span>
              </>
            )}
          </NavLink>
        )}
      </div>
    </nav>
  );
}

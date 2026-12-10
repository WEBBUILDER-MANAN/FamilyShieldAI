import type { ComponentType } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useSlidingGlass } from "../../hooks/useSlidingGlass";
import { cn } from "../../lib/cn";
import { CountBadge } from "../ui/Badge";

export interface GlassTab {
  to: string;
  label: string;
  Icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number;
}

const isActive = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

/**
 * iOS-style floating tab bar made of liquid glass: the tabs sit in one refracting glass capsule and the
 * main action has its own glass button beside it. The selected tab is marked by a sliding glass pill
 * (see useSlidingGlass): press and drag it along the bar, and let go to open the tab under your finger. Taps and keyboard use ordinary links.
 */
export function GlassTabBar({ tabs, action }: { tabs: GlassTab[]; action?: GlassTab }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const active = tabs.findIndex((t) => isActive(pathname, t.to));

  const { ref, pillRef, handlers, under } = useSlidingGlass<HTMLUListElement>(active, (i) => navigate(tabs[i].to), "glass-tint");
  const lit = under ?? active;

  return (
    <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(env(safe-area-inset-bottom),10px)]">
      <div className="mx-auto flex max-w-md animate-glass-in items-center gap-2.5">
        <div data-liquid="bar" className="glass pointer-events-auto relative min-w-0 flex-1 rounded-full p-1">
          <ul ref={ref} className="relative flex touch-pan-y select-none" {...handlers}>
            <li aria-hidden ref={(el) => { pillRef.current = el; }} className="glass-tint pointer-events-none absolute left-0 top-0 rounded-full opacity-0" />

            {tabs.map(({ to, label, Icon, badge }, i) => (
              <li key={to} data-slide className={cn("relative flex-1 transition-[scale] duration-300 ease-[var(--ease-spring)]", under === i && "scale-110")}>
                <NavLink to={to} draggable={false}
                  className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-full outline-offset-[-2px] [-webkit-tap-highlight-color:transparent]">
                  <span className="relative flex h-7 w-11 items-center justify-center">
                    <Icon className={cn("size-[22px] transition-colors duration-300", i === lit ? "text-primary" : "text-on-surface")} strokeWidth={i === lit ? 2.2 : 1.8} />
                    {badge !== undefined && <CountBadge count={badge} />}
                  </span>
                  <span className={cn("text-label-sm transition-colors duration-300", i === lit ? "font-semibold text-primary" : "text-on-surface")}>{label}</span>
                </NavLink>
              </li>
            ))}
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

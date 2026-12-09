import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { cn } from "../../lib/cn";

/**
 * iOS-style navigation bar: floating glass controls over a soft fade, and a large title that scrolls
 * away and reappears as a small centred glass title.
 */
export function PageHeader({ title, subtitle, back, actions, eyebrow }: {
  title: string; subtitle?: string; back?: boolean | string; actions?: ReactNode; eyebrow?: ReactNode;
}) {
  const navigate = useNavigate();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const node = titleRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!e.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const goBack = () => {
    if (typeof back === "string") navigate(back);
    else if (window.history.state?.idx > 0) navigate(-1);
    else navigate("/home");
  };

  return (
    <>
      <header className="sticky top-0 z-20 -mx-5 px-4 pb-3 pt-[max(env(safe-area-inset-top),10px)]">
        {/* Soft progressive fade so content dissolves under the bar */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -bottom-4 bg-gradient-to-b from-background via-background/75 to-transparent backdrop-blur-[6px] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
        <div className="relative flex min-h-11 items-center gap-2">
          {back ? (
            <GlassIconButton label="Go back" onClick={goBack}>
              <ChevronLeft className="size-6" strokeWidth={2} />
            </GlassIconButton>
          ) : <span className="w-11" />}
          <div className="flex min-w-0 flex-1 justify-center">
            <span aria-hidden={!collapsed} data-liquid="button"
              className={cn("glass flex h-10 max-w-full items-center truncate rounded-full px-4 text-title text-on-surface transition-[opacity,scale,translate] duration-500 ease-[var(--ease-spring)]",
                collapsed ? "opacity-100" : "pointer-events-none -translate-y-1 scale-75 opacity-0")}>
              <span className="truncate">{title}</span>
            </span>
          </div>
          {actions ? (
            <div data-liquid="button" className="glass flex shrink-0 items-center gap-1 rounded-full p-1">{actions}</div>
          ) : <span className="w-11" />}
        </div>
      </header>
      <div className="mb-3 px-0.5">
        {eyebrow && <div className="mb-1">{eyebrow}</div>}
        <h1 ref={titleRef} className="text-display text-on-surface">{title}</h1>
        {subtitle && <p className="mt-1 text-body-lg text-on-surface-variant">{subtitle}</p>}
      </div>
    </>
  );
}

/** Round liquid-glass button for navigation bars. */
export function GlassIconButton({ label, onClick, children, className }: { label: string; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} data-liquid="button"
      className={cn("glass relative flex size-11 shrink-0 items-center justify-center rounded-full text-on-surface transition-transform duration-300 ease-[var(--ease-spring)] active:scale-110 [-webkit-tap-highlight-color:transparent]", className)}>
      {children}
    </button>
  );
}

export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`animate-enter mx-auto w-full max-w-xl px-5 pb-8 ${className}`}>{children}</main>;
}

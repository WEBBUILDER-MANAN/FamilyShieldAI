import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "../../lib/cn";

export function Toggle({ label, description, checked, onChange, disabled, icon }: {
  label: string; description?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; icon?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-h-14 items-center gap-4 py-2">
      {icon && <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">{icon}</span>}
      <div className="flex-1">
        <label htmlFor={id} className="text-title text-on-surface">{label}</label>
        {description && <p className="text-body text-on-surface-variant">{description}</p>}
      </div>
      <button id={id} role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn("relative h-8 w-[52px] shrink-0 rounded-full transition-colors disabled:opacity-50", checked ? "bg-primary-container" : "bg-surface-highest")}>
        <span className={cn("absolute left-0 top-1 h-6 w-7 rounded-full bg-white shadow-[inset_1px_1px_0_-0.5px_white,0_0_0_0.5px_rgb(0_20_80/0.12),0_3px_8px_rgb(0_0_0/0.18)] transition-[translate,scale] duration-500 ease-[var(--ease-spring)] active:scale-x-125", checked ? "translate-x-[21px]" : "translate-x-1")} />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const thumbRef = useRef<HTMLSpanElement>(null);
  const prev = useRef(index);
  useLayoutEffect(() => {
    if (prev.current === index) return;
    prev.current = index;
    if (!thumbRef.current?.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    thumbRef.current.animate(
      [{ transform: "scale(1,1)" }, { transform: "scale(1.12,0.86)", offset: 0.35 }, { transform: "scale(0.97,1.04)", offset: 0.7 }, { transform: "scale(1,1)" }],
      { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [index]);
  return (
    <div role="tablist" aria-label={label} data-liquid="bar" className="glass relative flex rounded-full p-1">
      <span aria-hidden className="pointer-events-none absolute inset-y-1 left-1 transition-transform duration-500 ease-[var(--ease-spring)]"
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}>
        <span ref={thumbRef} className="block h-full w-full rounded-full bg-white/85 shadow-[inset_1.5px_1.5px_0_-0.5px_white,0_0_0_0.5px_rgb(0_20_80/0.1),0_4px_14px_rgb(0_40_142/0.16)]" />
      </span>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn("relative flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-label-lg transition-colors duration-300 [-webkit-tap-highlight-color:transparent]",
            value === o.value ? "text-primary" : "text-on-surface")}>
          {o.label}
          {o.count ? <span className="rounded-full bg-error px-1.5 text-[10px] font-bold text-white tabular">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

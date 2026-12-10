import { useSlidingGlass } from "../../hooks/useSlidingGlass";
import { useId, type ReactNode } from "react";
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
  const { ref, pillRef, handlers, under } = useSlidingGlass<HTMLDivElement>(index, (i) => onChange(options[i].value),
    "bg-white/85 shadow-[inset_1.5px_1.5px_0_-0.5px_white,0_0_0_0.5px_rgb(0_20_80/0.1),0_4px_14px_rgb(0_40_142/0.16)]");
  const lit = under === null ? value : options[under]?.value;
  return (
    <div role="tablist" aria-label={label} data-liquid="bar" className="glass relative flex touch-pan-y select-none rounded-full p-1" ref={ref} {...handlers}>
      <span aria-hidden ref={(el) => { pillRef.current = el; }} className="pointer-events-none absolute left-0 top-0 rounded-full opacity-0 bg-white/85 shadow-[inset_1.5px_1.5px_0_-0.5px_white,0_0_0_0.5px_rgb(0_20_80/0.1),0_4px_14px_rgb(0_40_142/0.16)]" />
      {options.map((o, i) => (
        <button key={o.value} data-slide role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn("relative flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-label-lg transition-[color,scale] duration-300 [-webkit-tap-highlight-color:transparent]",
            lit === o.value ? "text-primary" : "text-on-surface", under === i && "scale-110")}>
          {o.label}
          {o.count ? <span className="rounded-full bg-error px-1.5 text-[10px] font-bold text-white tabular">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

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
        <span className={cn("absolute left-0 top-1 size-6 rounded-full bg-white shadow transition-transform duration-200", checked ? "translate-x-[24px]" : "translate-x-1")} />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 rounded-full bg-surface-container p-1">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn("pressable flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-label-lg transition-colors",
            value === o.value ? "bg-surface-bright text-primary shadow-card" : "text-on-surface-variant")}>
          {o.label}
          {o.count ? <span className="rounded-full bg-error px-1.5 text-[10px] font-bold text-white tabular">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

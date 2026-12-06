import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

interface Base { label: string; hint?: string; error?: string | null; icon?: ReactNode; trailing?: ReactNode }

const shell = (error?: string | null) => cn(
  "flex items-center gap-3 rounded-md bg-surface-bright px-4 ring-1 transition-shadow focus-within:ring-2",
  error ? "ring-error focus-within:ring-error" : "ring-outline-variant focus-within:ring-royal",
);

function Wrap({ id, label, hint, error, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label-lg text-on-surface">{label}</label>
      {children}
      {error ? <p id={`${id}-err`} className="text-body text-error" role="alert">{error}</p>
        : hint ? <p id={`${id}-hint`} className="text-body text-on-surface-variant">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, Base & InputHTMLAttributes<HTMLInputElement>>(function Input(
  { label, hint, error, icon, trailing, className, ...rest }, ref) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <div className={shell(error)}>
        {icon && <span className="text-outline">{icon}</span>}
        <input ref={ref} id={id} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          className={cn("h-12 min-w-0 flex-1 bg-transparent text-body-lg text-on-surface outline-none placeholder:text-outline", className)} {...rest} />
        {trailing}
      </div>
    </Wrap>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, Base & TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { label, hint, error, className, ...rest }, ref) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <textarea ref={ref} id={id} aria-invalid={Boolean(error) || undefined}
        className={cn(shell(error), "min-h-28 w-full resize-none py-3 text-body-lg outline-none placeholder:text-outline", className)} {...rest} />
    </Wrap>
  );
});

export function Select({ label, hint, error, children, ...rest }: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <div className={shell(error)}>
        <select id={id} className="h-12 w-full bg-transparent text-body-lg text-on-surface outline-none" {...rest}>{children}</select>
      </div>
    </Wrap>
  );
}

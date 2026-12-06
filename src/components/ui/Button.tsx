import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../../lib/cn";

type Variant = "primary" | "secondary" | "tonal" | "ghost" | "danger" | "success";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary-container text-white shadow-[0_6px_16px_rgba(30,64,175,0.25)] hover:bg-primary",
  secondary: "bg-surface-bright text-primary ring-1 ring-outline-variant/70 hover:bg-primary-soft",
  tonal: "bg-primary-soft text-primary hover:bg-primary-tint",
  ghost: "bg-transparent text-primary hover:bg-primary-soft",
  danger: "bg-error text-white hover:bg-on-error-container",
  success: "bg-success text-white hover:bg-on-success-container",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  icon?: ReactNode;
  trailingIcon?: ReactNode;
  full?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, icon, trailingIcon, full, className, children, disabled, type = "button", ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "pressable inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "h-9 px-4 text-label-lg",
        size === "md" && "h-12 px-5 text-label-lg",
        size === "lg" && "h-14 px-6 text-title",
        full && "w-full",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-5 animate-spin" strokeWidth={2} /> : icon}
      {children}
      {!loading && trailingIcon}
    </button>
  );
});

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label}
      className={cn("pressable relative inline-flex size-11 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container", className)}
      {...rest}>
      {children}
    </button>
  );
}

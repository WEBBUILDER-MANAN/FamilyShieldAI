import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "../../lib/cn";

interface Props { leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; to?: string; onClick?: () => void; className?: string; chevron?: boolean; unread?: boolean }

export function ListRow({ leading, title, subtitle, trailing, to, onClick, className, chevron = Boolean(to || onClick), unread }: Props) {
  const inner = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-title", unread && "font-bold")}>{title}</div>
        {subtitle && <div className="mt-0.5 line-clamp-2 text-body text-on-surface-variant">{subtitle}</div>}
      </div>
      {trailing}
      {chevron && <ChevronRight className="size-5 shrink-0 text-outline" strokeWidth={1.75} />}
    </>
  );
  const cls = cn("flex min-h-[64px] w-full items-center gap-3.5 px-4 py-3 text-left", (to || onClick) && "pressable transition-colors hover:bg-surface-low", className);
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("divide-y divide-surface-high overflow-hidden rounded-lg bg-surface-bright shadow-card", className)}>{children}</div>;
}

export function IconTile({ children, tone = "primary" }: { children: ReactNode; tone?: "primary" | "teal" | "warning" | "error" | "neutral" | "success" }) {
  const t = {
    primary: "bg-primary-soft text-primary", teal: "bg-secondary-soft text-secondary", warning: "bg-warning-container text-warning",
    error: "bg-error-container text-error", neutral: "bg-surface-container text-on-surface-variant", success: "bg-success-container text-success",
  }[tone];
  return <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[14px]", t)}>{children}</span>;
}

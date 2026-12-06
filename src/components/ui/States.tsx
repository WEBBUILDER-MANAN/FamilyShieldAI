import type { ReactNode } from "react";
import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "./Button";
import { cn } from "../../lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-surface-container", className)} aria-hidden />;
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-[72px] rounded-lg" />)}
    </div>
  );
}

export function EmptyState({ icon, title, body, action, className }: { icon: ReactNode; title: string; body: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-lg bg-surface-bright px-6 py-10 text-center shadow-card", className)}>
      <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">{icon}</div>
      <h3 className="text-title-lg">{title}</h3>
      <p className="mt-1.5 max-w-xs text-body text-on-surface-variant">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  const offline = /offline|network|fetch/i.test(error.message);
  return (
    <div role="alert" className="flex flex-col items-center rounded-lg bg-surface-bright px-6 py-8 text-center shadow-card">
      <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-error-container text-error">
        {offline ? <WifiOff className="size-6" strokeWidth={1.75} /> : <AlertTriangle className="size-6" strokeWidth={1.75} />}
      </div>
      <h3 className="text-title">{offline ? "You're offline" : "Couldn't load this"}</h3>
      <p className="mt-1 max-w-xs text-body text-on-surface-variant">{error.message}</p>
      {onRetry && <Button variant="tonal" size="sm" className="mt-4" icon={<RefreshCw className="size-4" />} onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function InlineNotice({ tone = "info", icon, children }: { tone?: "info" | "warning" | "error" | "success"; icon?: ReactNode; children: ReactNode }) {
  const t = {
    info: "bg-primary-soft text-primary",
    warning: "bg-warning-container text-on-warning-container",
    error: "bg-error-container text-on-error-container",
    success: "bg-success-container text-on-success-container",
  }[tone];
  return <div className={cn("flex items-start gap-3 rounded-md px-4 py-3 text-body", t)}>{icon && <span className="mt-0.5 shrink-0">{icon}</span>}<div className="flex-1">{children}</div></div>;
}

import type { HTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn";

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg bg-surface-bright p-5 shadow-card", className)} {...rest}>{children}</div>;
}

export function CardLink({ to, className, children, state }: { to: string; className?: string; children: ReactNode; state?: unknown }) {
  return (
    <Link to={to} state={state} className={cn("pressable block rounded-lg bg-surface-bright p-5 shadow-card transition-shadow hover:shadow-raised", className)}>
      {children}
    </Link>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 mt-7 flex items-center justify-between">
      <h2 className="text-title-lg text-on-surface">{title}</h2>
      {action}
    </div>
  );
}

import type { ReactNode } from "react";
import { ShieldMark } from "../../components/Logo";
import { StatusBanners } from "../../components/layout/AppShell";
import { PageHeader } from "../../components/layout/PageHeader";

export function AuthLayout({ title, subtitle, children, back, footer }: { title: string; subtitle: string; children: ReactNode; back?: boolean | string; footer?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <StatusBanners />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-[max(env(safe-area-inset-bottom),24px)]">
        {back ? <PageHeader title="" back={back} /> : <div className="h-[max(env(safe-area-inset-top),32px)]" />}
        <div className="animate-enter">
          <div className="mb-6 flex size-16 items-center justify-center rounded-[20px] bg-surface-bright shadow-card"><ShieldMark size={42} /></div>
          <h1 className="text-headline">{title}</h1>
          <p className="mt-1.5 text-body-lg text-on-surface-variant">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
        {footer && <div className="mt-auto pt-8 text-center text-body-lg text-on-surface-variant">{footer}</div>}
      </main>
    </div>
  );
}

export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className="text-label-lg text-primary" aria-label={shown ? "Hide password" : "Show password"}>
      {shown ? "Hide" : "Show"}
    </button>
  );
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Include at least one letter and one number.";
  return null;
}

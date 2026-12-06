import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { IconButton } from "../ui/Button";

export function PageHeader({ title, subtitle, back, actions, eyebrow }: {
  title: string; subtitle?: string; back?: boolean | string; actions?: ReactNode; eyebrow?: ReactNode;
}) {
  const navigate = useNavigate();
  const goBack = () => {
    if (typeof back === "string") navigate(back);
    else if (window.history.state?.idx > 0) navigate(-1);
    else navigate("/home");
  };
  return (
    <header className="sticky top-0 z-20 -mx-5 mb-2 bg-background/90 px-5 pb-3 pt-[max(env(safe-area-inset-top),12px)] backdrop-blur-md">
      <div className="flex min-h-11 items-center gap-2">
        {back && (
          <IconButton label="Go back" onClick={goBack} className="-ml-2.5">
            <ArrowLeft className="size-6" strokeWidth={1.75} />
          </IconButton>
        )}
        <div className="flex-1" />
        {actions}
      </div>
      {eyebrow && <div className="mt-1">{eyebrow}</div>}
      <h1 className="mt-1 text-headline text-on-surface">{title}</h1>
      {subtitle && <p className="mt-1 text-body-lg text-on-surface-variant">{subtitle}</p>}
    </header>
  );
}

export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`animate-enter mx-auto w-full max-w-xl px-5 pb-8 ${className}`}>{children}</main>;
}

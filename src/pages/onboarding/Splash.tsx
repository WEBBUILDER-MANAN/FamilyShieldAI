import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { ShieldMark, Wordmark } from "../../components/Logo";
import { useAuth } from "../../hooks/useAuth";

export const ONBOARDED_KEY = "familyshield-onboarded";

export default function Splash() {
  const { ready, user } = useAuth();
  const [minElapsed, setMinElapsed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinElapsed(true), 1400);
    return () => clearTimeout(t);
  }, []);

  if (ready && minElapsed) {
    if (user) return <Navigate to="/home" replace />;
    return <Navigate to={localStorage.getItem(ONBOARDED_KEY) ? "/auth/login" : "/welcome"} replace />;
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-8">
      <div className="pointer-events-none absolute -top-32 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,#DDE1FF_0%,transparent_65%)]" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 size-[420px] rounded-full bg-[radial-gradient(circle,#CCFBF1_0%,transparent_65%)]" />
      <div className="relative flex flex-col items-center">
        <div className="relative mb-7 flex size-32 items-center justify-center">
          <span className="absolute inset-0 animate-pulse-ring rounded-full bg-primary-tint" />
          <span className="absolute inset-0 animate-pulse-ring rounded-full bg-primary-tint [animation-delay:1.2s]" />
          <span className="relative flex size-28 items-center justify-center rounded-[34px] bg-surface-bright shadow-raised animate-float">
            <ShieldMark size={72} />
          </span>
        </div>
        <Wordmark className="text-[32px] leading-10 animate-enter" />
        <p className="mt-2 text-center text-body-lg text-on-surface-variant animate-enter [animation-delay:120ms]">
          Your family. Your trust. Your digital shield.
        </p>
        <div className="mt-12 flex gap-1.5" role="status" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2 animate-bounce rounded-full bg-royal" style={{ animationDelay: `${i * 140}ms` }} />
          ))}
        </div>
      </div>
      <p className="absolute bottom-[max(env(safe-area-inset-bottom),24px)] text-label-sm text-outline">AI for Good · Made for Indian families</p>
    </div>
  );
}

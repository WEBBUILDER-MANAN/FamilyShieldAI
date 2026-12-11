import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BadgeAlert, FileAudio, Fingerprint, HandCoins, Landmark, MicOff, PhoneOff, ShieldCheck, Smartphone, Users, Video, EyeOff } from "lucide-react";
import { ShieldMark } from "../../components/Logo";
import { Button } from "../../components/ui/Button";
import { StatusBanners } from "../../components/layout/AppShell";
import { cn } from "../../lib/cn";
import { ONBOARDED_KEY } from "./Splash";

function Point({ icon, title, body, tone = "primary" }: { icon: ReactNode; title: string; body: string; tone?: "primary" | "teal" | "error" }) {
  const t = { primary: "bg-primary-soft text-primary", teal: "bg-secondary-soft text-secondary", error: "bg-error-container text-error" }[tone];
  return (
    <li className="flex gap-4 rounded-lg bg-surface-bright p-4 shadow-card">
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[14px]", t)}>{icon}</span>
      <div><p className="text-title">{title}</p><p className="mt-0.5 text-body text-on-surface-variant">{body}</p></div>
    </li>
  );
}

const SLIDES: { hero: ReactNode; title: string; body: string; points?: ReactNode }[] = [
  {
    hero: <ShieldMark size={96} />,
    title: "A calm, trusted shield for your whole family",
    body: "FamilyShield AI helps you check suspicious messages, calls and videos — and brings your family in before money moves.",
    points: (
      <ul className="flex flex-col gap-3">
        <Point icon={<BadgeAlert className="size-5" />} title="ScamGuard AI" body="Paste any SMS or WhatsApp message for an explained risk check." />
        <Point icon={<FileAudio className="size-5" />} title="VoiceShield & Deepfake Detector" body="Analyse recordings and videos you choose to share." tone="teal" />
        <Point icon={<Users className="size-5" />} title="Family payment approval" body="A trusted family member reviews big, pressured payments." />
      </ul>
    ),
  },
  {
    hero: <span className="flex size-24 items-center justify-center rounded-[30px] bg-error-container text-error"><Landmark className="size-12" strokeWidth={1.5} /></span>,
    title: "What is a “digital arrest” scam?",
    body: "Fraudsters pose as CBI, ED, police, customs or courier officials. They claim you're linked to a crime, keep you on a video call, and demand money to “clear your name”.",
    points: (
      <ul className="flex flex-col gap-3">
        <Point tone="error" icon={<Video className="size-5" />} title="There is no ‘digital arrest’ in Indian law" body="Real police never arrest or question anyone over a video call." />
        <Point tone="error" icon={<HandCoins className="size-5" />} title="Agencies never ask for money" body="No ‘verification deposit’, ‘fine’ or ‘RBI safe account’ is ever genuine." />
        <Point tone="error" icon={<EyeOff className="size-5" />} title="Secrecy is the red flag" body="“Don't tell your family” is exactly when you should." />
      </ul>
    ),
  },
  {
    hero: <span className="flex size-24 items-center justify-center rounded-[30px] bg-secondary-container text-secondary"><Users className="size-12" strokeWidth={1.5} /></span>,
    title: "Protection works best together",
    body: "Invite parents, children and trusted relatives. When something looks wrong, FamilyShield helps you pause and reach the people you trust.",
    points: (
      <ul className="flex flex-col gap-3">
        <Point tone="teal" icon={<ShieldCheck className="size-5" />} title="Secure invitations" body="Family join with a one-time code sent to their own email — no one can add themselves." />
        <Point tone="teal" icon={<BadgeAlert className="size-5" />} title="Shared alerts" body="Send an emergency alert to your family with one tap." />
      </ul>
    ),
  },
  {
    hero: <span className="flex size-24 items-center justify-center rounded-[30px] bg-primary-soft text-primary"><Fingerprint className="size-12" strokeWidth={1.5} /></span>,
    title: "Your privacy, respected",
    body: "FamilyShield asks for almost nothing. Here is exactly what we use — and what we never touch.",
    points: (
      <ul className="flex flex-col gap-3">
        <Point icon={<Smartphone className="size-5" />} title="Internet only" body="Used to analyse content you submit and sync with your family." />
        <Point icon={<FileAudio className="size-5" />} title="Files you pick" body="Android's file picker gives access only to the single file you choose. Media is deleted after analysis." />
        <Point tone="teal" icon={<MicOff className="size-5" />} title="Never: microphone, contacts, SMS, call logs" body="We never record calls, read your messages or monitor other apps." />
        <Point tone="teal" icon={<PhoneOff className="size-5" />} title="Never: OTPs, UPI PINs or bank logins" body="FamilyShield does not connect to your bank or block real payments." />
      </ul>
    ),
  },
];

export default function Onboarding() {
  const [i, setI] = useState(0);
  const navigate = useNavigate();
  const s = SLIDES[i];
  const last = i === SLIDES.length - 1;
  const finish = (to: string) => {
    localStorage.setItem(ONBOARDED_KEY, "1");
    navigate(to, { replace: true });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <StatusBanners />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-[max(env(safe-area-inset-top),16px)]">
        <div className="flex h-12 items-center justify-between">
          <div className="flex gap-1.5" aria-label={`Step ${i + 1} of ${SLIDES.length}`}>
            {SLIDES.map((_, n) => <span key={n} className={cn("h-1.5 rounded-full transition-all duration-300", n === i ? "w-7 bg-royal" : "w-1.5 bg-outline-variant")} />)}
          </div>
          {!last && <button onClick={() => finish("/auth/signup")} className="pressable h-10 px-3 text-label-lg text-primary">Skip</button>}
        </div>
        <div key={i} className="animate-enter flex flex-1 flex-col">
          <div className="mt-6 flex justify-center">{s.hero}</div>
          <h1 className="mt-7 text-center text-headline">{s.title}</h1>
          <p className="mt-3 text-center text-body-lg text-on-surface-variant">{s.body}</p>
          <div className="mt-7">{s.points}</div>
        </div>
        <div className="sticky bottom-0 -mx-5 mt-6 flex flex-col gap-2 bg-gradient-to-t from-background via-background to-transparent px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-4">
          {last ? (
            <>
              <Button size="lg" full onClick={() => finish("/auth/signup")}>Create my account</Button>
              <Button size="lg" full variant="ghost" onClick={() => finish("/auth/login")}>I already have an account</Button>
            </>
          ) : (
            <div className="flex gap-3">
              {i > 0 && <Button size="lg" variant="secondary" onClick={() => setI(i - 1)}>Back</Button>}
              <Button size="lg" full trailingIcon={<ArrowRight className="size-5" />} onClick={() => setI(i + 1)}>Continue</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

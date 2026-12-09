import type { ReactNode } from "react";
import {
  ArrowRight, AudioLines, Bell, BookOpen, Check, ChevronDown, Clapperboard, Download, EyeOff, Globe, HandCoins,
  KeyRound, Lock, Menu, MessageSquareWarning, MonitorPlay, PhoneCall, PhoneIncoming, PhoneOff, Quote, ShieldCheck, Siren, Smartphone, Trash2,
  UserX, Users, Wallet, X, Image as ImageIcon, QrCode, AppWindow, Bot, Languages, Mic, Volume2,
} from "lucide-react";
import { ShieldMark, Wordmark } from "../../src/components/Logo";
import { cn } from "../../src/lib/cn";
import { LANGUAGES, LANG_CODES } from "../../supabase/functions/_shared/languages";

/** Static landing page for FamilyShield AI, rendered to plain HTML at build time (no JavaScript ships). */

const APP = "https://familyshieldai.netlify.app";
const APK_URL = "download/FamilyShieldAI.apk";

function Phone({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={cn("rounded-[44px] bg-[#111827] p-[9px] shadow-raised ring-1 ring-black/5", className)}>
      <img src={src} alt={alt} width={390} height={844} loading="lazy" decoding="async"
        className="block h-auto w-full rounded-[36px] bg-surface" />
    </div>
  );
}

function Section({ id, eyebrow, title, intro, children, className }: {
  id?: string; eyebrow: string; title: ReactNode; intro?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section id={id} className={cn("scroll-mt-24 px-5 py-20 sm:py-24", className)}>
      <div className="mx-auto max-w-6xl">
        <p className="text-label uppercase tracking-[0.14em] text-teal">{eyebrow}</p>
        <h2 className="mt-3 max-w-3xl text-[30px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[40px]">{title}</h2>
        {intro && <p className="mt-4 max-w-2xl text-[17px] leading-7 text-on-surface-variant">{intro}</p>}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

const SCAM_STEPS = [
  { Icon: PhoneCall, title: "The call", body: "Someone claiming to be from CBI, police, customs, TRAI or RBI calls or video-calls, often with a uniform and an office backdrop." },
  { Icon: Siren, title: "The accusation", body: "A parcel with drugs in your name, your Aadhaar linked to money laundering, an arrest warrant. Fear does the rest." },
  { Icon: PhoneOff, title: "The isolation", body: "“You are under digital arrest. Stay on camera. Don't tell your family.” Victims are kept on calls for hours." },
  { Icon: Wallet, title: "The payment", body: "A “verification deposit” or “security amount” to clear your name, promised to be refunded. It never is." },
];

const FEATURES = [
  { Icon: MessageSquareWarning, tone: "bg-primary-soft text-primary", title: "ScamGuard AI", body: "Paste or share any SMS, WhatsApp, e-mail or job offer. Get a risk score, the exact phrases that look suspicious and what to do next." },
  { Icon: AudioLines, tone: "bg-secondary-soft text-secondary", title: "VoiceShield", body: "Upload a recording you choose to share. FamilyShield transcribes it and flags scam tactics and audio artefacts." },
  { Icon: Clapperboard, tone: "bg-tertiary-container text-tertiary", title: "Deepfake Detector", body: "Check a video for lip-sync drift, face blending and other visible inconsistencies, with an honest confidence level." },
  { Icon: ImageIcon, tone: "bg-tertiary-container text-tertiary", title: "Photo Check", body: "Check a profile photo for signs of AI generation or a face swap, a payment screenshot for editing, or a “warrant” or job letter for forgery. Always a likelihood, never a verdict." },
  { Icon: QrCode, tone: "bg-secondary-soft text-secondary", title: "Link, QR & UPI Check", body: "Scan a payment QR or paste a link, UPI ID, number or e-mail. Look-alike brands, brand-new websites, “refund” UPI IDs and numbers other families reported are flagged before you pay." },
  { Icon: AppWindow, tone: "bg-warning-container text-warning", title: "App Safety", body: "On Android, find screen-sharing apps like AnyDesk, apps installed from WhatsApp files, and apps with SMS or Accessibility access. Check an APK before installing it." },
  { Icon: Bot, tone: "bg-primary-soft text-primary", title: "Safety Assistant", body: "Ask “Is this CBI call real?” in English or Hindi. Short, calm answers that point to the right tool. It never asks for, and hides, any OTP or PIN you type." },
  { Icon: Users, tone: "bg-secondary-soft text-secondary", title: "Family Network", body: "Connect parents, children and grandparents. Share warnings, add trusted contacts and send an SOS in one tap." },
  { Icon: HandCoins, tone: "bg-warning-container text-warning", title: "Family Payment Verification", body: "Practise the pause: before a big or unusual payment, a trusted family member approves or stops it. Start it straight from a scanned payment QR. FamilyShield never moves money." },
  { Icon: PhoneIncoming, tone: "bg-error-container text-on-error-container", title: "Call Shield", body: "On Android, a warning while the phone is still ringing if your family or several people reported the number, or the call is from abroad. Matching happens on your phone." },
  { Icon: MonitorPlay, tone: "bg-primary-soft text-primary", title: "Meeting Shield", body: "On a PC, share a Google Meet, Zoom or Webex tab and get a live scam-risk score every 20 seconds, in a small window that floats over the meeting." },
  { Icon: Bell, tone: "bg-primary-soft text-primary", title: "Alert Centre", body: "Emergencies, approvals and scam warnings arrive in real time, and as phone notifications even when the app is closed." },
  { Icon: BookOpen, tone: "bg-surface-container text-on-surface", title: "Safety Intelligence", body: "Short, plain-language guides on digital arrest, KYC fraud, fake parcels and more. They work offline too." },
];

const PROMISES = [
  { Icon: KeyRound, title: "Never asks for OTPs, UPI PINs or bank logins", body: "FamilyShield has no reason to know them, and will remind you that nobody else does either." },
  { Icon: EyeOff, title: "Doesn't record calls or read your apps", body: "You choose what to check. The app asks for internet and, only when you use them, notifications, the camera for QR codes and the caller-ID role, which shows the number of a ringing call, never its sound. It never reads your SMS." },
  { Icon: Trash2, title: "Media deleted after analysis", body: "Photos, documents, audio and video you upload are removed as soon as they are checked, unless you choose to keep them. QR codes are read on your phone." },
  { Icon: Lock, title: "Your data stays yours", body: "Each person can only see their own scans. Family members see only what is shared with the family." },
  { Icon: UserX, title: "Invitations can't be guessed", body: "Joining a family needs a one-time code and the invited, verified email. Knowing someone's email gets you nothing." },
  { Icon: ShieldCheck, title: "Honest AI", body: "If the evidence is thin the answer is “uncertain”. If the AI is unavailable you see that, never a made-up result." },
];

const FAQ = [
  { q: "Is FamilyShield AI free?", a: "Yes. It is a free prototype built for the INNOTECH 2026 AI for Good competition." },
  { q: "Does it block payments or connect to my bank?", a: "No. FamilyShield never connects to any bank or UPI app and cannot pause or block a real payment. The Family Circuit Breaker is a practice simulator that helps families build the habit of pausing and checking together." },
  { q: "Can the AI be wrong?", a: "Yes. It is guidance, not a guarantee, and every result says so. It explains why it reached a verdict, quotes the evidence it used, and says “uncertain” rather than guess. Voice-cloning and deepfake detection in particular can never be certain." },
  { q: "Which languages does it support?", a: "15: Hindi, English, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Kashmiri and Konkani. Switch with one tap from the home screen or Settings. AI results, translations and the assistant answer in your language. English and Hindi are fully reviewed; the other 13 are in Beta, so some detailed screens may still show English. Reading aloud uses your phone's own voices, so a language with no voice installed (often Kashmiri or Konkani) shows the text instead." },
  { q: "Do my family members need to install it?", a: "To be part of your family circle, yes: each person creates their own free account and joins with the one-time code you send them. They can use the Android app or the web version." },
  { q: "Can it read my SMS or watch my calls automatically?", a: "No, by design. Android and iPhone don't let ordinary apps read other apps' messages or listen to calls, and FamilyShield doesn't ask for SMS access. Instead, share any message or screenshot to FamilyShield from the Share menu, and Call Shield warns about reported numbers while the phone rings." },
  { q: "Can it tell for sure if a photo or video is a deepfake?", a: "No tool can. FamilyShield shows the visible signs it found and a likelihood, and says “uncertain” when the signs are weak. Use it as a reason to pause and verify, not as proof." },
  { q: "Is there an iPhone app?", a: "Not yet. iPhone users can use the web version in Safari, with everything except notifications while the app is closed." },
  { q: "What should I do if I'm being targeted right now?", a: "Hang up. Don't pay and don't share any OTP or PIN. Talk to someone you trust. Call the National Cyber Crime Helpline on 1930 or report at cybercrime.gov.in. If money has already gone, call 1930 straight away: acting fast improves the chance of stopping it." },
];

export default function Landing() {
  const appHref = `${APP}/welcome`;
  const appLabel = "Use in browser";

  return (
    <div className="min-h-dvh overflow-x-clip bg-background text-on-surface">
      {/* Header */}
      <header className="sticky top-0 z-40 px-3 pt-3">
        <div data-liquid="bar" className="glass relative mx-auto flex h-16 max-w-6xl items-center gap-6 rounded-full pl-4 pr-2 sm:pl-5 sm:pr-2.5">
          <a href="#top" className="flex items-center gap-2.5" aria-label="FamilyShield AI home">
            <ShieldMark size={32} />
            <Wordmark className="whitespace-nowrap text-[17px] sm:text-[19px]" />
          </a>
          <nav aria-label="Sections" className="ml-auto hidden items-center gap-1 text-label-lg text-on-surface-variant md:flex">
            {[["#features", "Features"], ["#how", "How it works"], ["#privacy", "Privacy"], ["#faq", "FAQ"]].map(([href, label]) => (
              <a key={href} href={href} className="group relative rounded-full px-4 py-2 transition-colors hover:text-primary">
                <span aria-hidden className="glass-lens absolute inset-0 scale-75 rounded-full opacity-0 transition-[scale,opacity] duration-500 ease-[var(--ease-spring)] group-hover:scale-100 group-hover:opacity-100" />
                <span className="relative">{label}</span>
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {/* Phone menu */}
            <details data-menu className="group relative md:hidden">
              <summary aria-label="Menu" className="flex size-10 cursor-pointer list-none items-center justify-center rounded-full text-on-surface transition-transform duration-300 ease-[var(--ease-spring)] active:scale-110 [&::-webkit-details-marker]:hidden">
                <Menu className="size-5 group-open:hidden" />
                <X className="hidden size-5 group-open:block" />
              </summary>
              <nav aria-label="Sections"
                className="absolute bg-[rgb(255_255_255/0.96)] shadow-[inset_1.5px_1.5px_0_-0.5px_white,0_0_0_0.5px_rgb(0_20_80/0.12),0_18px_40px_-8px_rgb(0_40_142/0.28)] right-0 top-[calc(100%+14px)] flex w-56 origin-top-right animate-glass-in flex-col rounded-[26px] p-2 text-title">
                {[["#features", "Features"], ["#how", "How it works"], ["#privacy", "Privacy"], ["#faq", "FAQ"]].map(([href, label]) => (
                  <a key={href} href={href} className="rounded-full px-4 py-3 transition-colors hover:bg-primary-soft active:bg-primary-soft">{label}</a>
                ))}
                <a href={`${APP}/auth/login`} className="mt-1 rounded-full border-t border-white/70 px-4 py-3 text-primary hover:bg-primary-soft">Sign in</a>
              </nav>
            </details>
            <a href={`${APP}/auth/login`} className="hidden h-10 items-center rounded-full px-4 text-label-lg text-primary hover:bg-primary-soft sm:flex">Sign in</a>
            <a href={appHref} className="pressable flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary-container px-4 text-label-lg text-white shadow-card hover:bg-primary">
              Get started <ArrowRight className="size-4" />
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="relative px-5 pb-20 pt-12 sm:pt-16 lg:pb-28">
          <div className="pointer-events-none absolute -top-40 left-[8%] size-[620px] rounded-full bg-[radial-gradient(circle,#DDE1FF_0%,transparent_62%)]" />
          <div className="pointer-events-none absolute -right-40 top-40 size-[560px] rounded-full bg-[radial-gradient(circle,#CCFBF1_0%,transparent_62%)]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.08fr_1fr]">
            <div className="animate-enter">
              <span data-liquid="button" className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-label text-on-surface-variant">
                <span className="size-2 rounded-full bg-teal" /> AI for Good · Made for Indian families
              </span>
              <h1 className="mt-6 text-[40px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[56px] lg:text-[62px]">
                Stop <span className="text-primary">“digital arrest”</span> scams before your family pays.
              </h1>
              <p className="mt-6 max-w-xl text-[18px] leading-8 text-on-surface-variant">
                FamilyShield AI checks suspicious messages, calls and videos, explains the warning signs in plain language,
                and brings your family in before any money moves.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href={APK_URL} download className="pressable flex h-14 items-center justify-center gap-2.5 rounded-full bg-primary-container px-7 text-[16px] font-semibold text-white shadow-raised hover:bg-primary">
                  <Download className="size-5" /> Download for Android
                </a>
                <a href={appHref} data-liquid="button" className="glass glass-sheen pressable relative flex h-14 items-center justify-center gap-2.5 rounded-full px-7 text-[16px] font-semibold text-primary">
                  <Globe className="size-5" /> {appLabel}
                </a>
              </div>
              <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-body text-on-surface-variant">
                {["Free", "Android 8.0 or newer", "Never asks for OTPs or UPI PINs"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-teal" strokeWidth={2.5} />{t}</li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-[460px] lg:max-w-none">
              <div className="relative mx-auto flex justify-center">
                <Phone src="screens/circuit.webp" alt="Family Circuit Breaker: Priya is asked to approve a ₹1,85,000 payment her father was pressured into, with the warning signs he reported"
                  className="absolute left-0 top-14 hidden w-[52%] -rotate-6 opacity-95 sm:block lg:-left-4" />
                <Phone src="screens/scamguard.webp" alt="ScamGuard AI result: a fake CBI message scored 95, high risk, with a calm explanation and an Alert my family button"
                  className="relative w-[64%] max-w-[300px] sm:ml-[30%] sm:rotate-2" />
              </div>
              <div data-liquid="panel" className="glass absolute -bottom-6 left-0 hidden max-w-[260px] animate-float rounded-[22px] p-4 sm:block lg:-left-8">
                <p className="flex items-center gap-1.5 text-label uppercase tracking-wider text-error"><Quote className="size-3.5" /> Evidence found</p>
                <p className="mt-1.5 text-body italic text-on-surface">“You are under digital arrest. Stay on this video call and do not tell anyone.”</p>
              </div>
            </div>
          </div>
          <p className="relative mx-auto mt-16 max-w-6xl text-center text-label text-outline lg:text-right">Real screens from the app, with an example scam message and demo family.</p>
        </section>

        {/* The scam */}
        <Section id="scam" eyebrow="The threat" className="bg-surface-bright"
          title={<>A “digital arrest” is not an arrest. It is a script.</>}
          intro="Fraudsters pretending to be officials keep people on video calls for hours, terrified and alone, until they transfer their savings. Older parents are frequent targets. The pattern is almost always the same.">
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SCAM_STEPS.map(({ Icon, title, body }, i) => (
              <li key={title} className="reveal relative rounded-xl bg-background p-6">
                <span className="absolute right-5 top-5 font-mono text-[13px] text-outline">0{i + 1}</span>
                <span className="flex size-12 items-center justify-center rounded-[16px] bg-error-container text-error"><Icon className="size-6" strokeWidth={1.7} /></span>
                <h3 className="mt-5 text-title-lg">{title}</h3>
                <p className="mt-2 text-body leading-6 text-on-surface-variant">{body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-col gap-4 rounded-xl bg-primary-container p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <ShieldCheck className="size-10 shrink-0 text-[#5EEAD4]" strokeWidth={1.6} />
            <p className="flex-1 text-[17px] leading-7">
              <strong>Indian law has no such thing as a “digital arrest”.</strong> Real police, CBI or RBI officers never demand money,
              OTPs or that you stay on a video call.
            </p>
            <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer"
              className="pressable shrink-0 rounded-full bg-white px-5 py-3 text-center text-label-lg text-primary hover:bg-primary-soft">
              Report: call 1930 or cybercrime.gov.in
            </a>
          </div>
        </Section>

        {/* Features */}
        <Section id="features" className="bg-[radial-gradient(55%_45%_at_8%_25%,#DDE1FF_0%,transparent_70%),radial-gradient(50%_45%_at_92%_75%,#CCFBF1_0%,transparent_70%)]" eyebrow="What it does" title="One calm place to check, explain and protect together."
          intro="Thirteen tools built around one idea: scams succeed when people are scared and alone. FamilyShield slows things down and brings family in.">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, tone, title, body }) => (
              <li key={title} data-liquid="panel" className="glass glass-sheen reveal relative rounded-[24px] p-6 transition-[translate,box-shadow] duration-500 ease-[var(--ease-spring)] hover:-translate-y-1">
                <span className={cn("flex size-12 items-center justify-center rounded-[16px]", tone)}><Icon className="size-6" strokeWidth={1.6} /></span>
                <h3 className="mt-5 text-title-lg">{title}</h3>
                <p className="mt-2 text-body leading-6 text-on-surface-variant">{body}</p>
              </li>
            ))}
            <li className="reveal flex flex-col justify-between rounded-[24px] bg-secondary-soft p-6">
              <p className="text-title-lg text-on-secondary-container">Works on Android and in any browser.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <a href={APK_URL} download className="pressable inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2.5 text-label-lg text-white"><Smartphone className="size-4" /> Android app</a>
                <a href={appHref} className="pressable inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-label-lg text-secondary"><Globe className="size-4" /> Web</a>
              </div>
            </li>
          </ul>
        </Section>

        {/* Languages */}
        <Section id="languages" className="bg-[radial-gradient(45%_55%_at_12%_70%,#CCFBF1_0%,transparent_70%),radial-gradient(40%_50%_at_88%_20%,#DDE1FF_0%,transparent_70%),radial-gradient(30%_40%_at_45%_95%,#FEF3C7_0%,transparent_70%)]" eyebrow="Your language"
          title={<>Scam help in <span lang="hi">हिन्दी</span>, <span lang="ta">தமிழ்</span>, <span lang="bn">বাংলা</span> and 12 more.</>}
          intro="Scammers write in every Indian language. FamilyShield reads them all and explains the risk in the language you are most comfortable with. Switch the whole app with one tap.">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <div data-liquid="panel" className="glass glass-sheen reveal relative self-start rounded-[28px] p-6">
              <p className="mb-4 text-title-lg">15 languages, one tap to switch</p>
              <ul className="flex flex-wrap gap-2.5" aria-label="Supported languages">
                {LANG_CODES.map((c) => (
                  <li key={c} lang={c} dir={LANGUAGES[c].rtl ? "rtl" : "ltr"} data-liquid="button"
                    className={cn("glass relative rounded-full px-4 py-2 text-title", (c === "en" || c === "hi") && "bg-primary-soft/80 text-primary ring-2 ring-primary/30")}>
                    {LANGUAGES[c].native}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-label text-on-surface-variant">English and Hindi fully reviewed · the other 13 in Beta. Urdu and Kashmiri read right-to-left.</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {[
                { Icon: MessageSquareWarning, t: "Multilingual scam detection", b: "Messages, voice notes and screenshots in any of the 15 languages, explained in yours." },
                { Icon: Languages, t: "Translate suspicious SMS", b: "One tap turns a Bengali or English message into Tamil, Hindi or your choice. OTPs and PINs are hidden first." },
                { Icon: Mic, t: "Ask by speaking", b: "Tap the mic and ask the Safety Assistant in your own words. The answer is read back to you." },
                { Icon: Volume2, t: "Alerts read aloud", b: "Results, family alerts and safety guides can be listened to on the phone, for elders who prefer hearing to reading." },
              ].map(({ Icon, t, b }) => (
                <li key={t} data-liquid="panel" className="glass reveal relative rounded-[22px] p-5">
                  <span className="flex size-10 items-center justify-center rounded-[14px] bg-primary-soft text-primary"><Icon className="size-5" strokeWidth={1.75} /></span>
                  <h3 className="mt-3 text-title">{t}</h3>
                  <p className="mt-1 text-body leading-6 text-on-surface-variant">{b}</p>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* Spotlights */}
        <section id="how" className="scroll-mt-24 bg-surface-bright px-5 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <p className="text-label uppercase tracking-[0.14em] text-teal">How it works</p>
            <h2 className="mt-3 max-w-3xl text-[30px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[40px]">From “is this real?” to a family decision in minutes.</h2>

            <Spotlight step="1" img="screens/scamguard-evidence.webp"
              alt="ScamGuard indicators: government impersonation, digital arrest threat, secrecy and payment demand, each with the quoted words from the message"
              title="Check it, and see exactly why it's risky"
              points={[
                "Paste a message, or upload a call recording or video you choose to share.",
                "Every warning quotes the words or moments it is based on, so you can see it for yourself.",
                "A clear risk score with the AI's confidence, plus steps that work in India: hang up, call back on an official number, 1930.",
                "Ordinary messages are left alone. Thin evidence gets “uncertain”, not a scary guess.",
              ]} />

            <Spotlight step="2" reverse img="screens/circuit.webp"
              alt="Approval request: Ramesh Sharma wants to pay ₹1,85,000 to a fake CBI inspector, with five warning signs listed for his daughter"
              title="Pause before the money moves"
              points={[
                "About to make a big payment under pressure? Send it to a trusted family member first.",
                "They see the amount, who is asking and the warning signs you noticed, then approve or stop it.",
                "Every decision is recorded in a timeline both of you can see.",
                "It's a practice simulator: FamilyShield never touches a real bank or UPI payment.",
              ]} />

            <Spotlight step="3" img="screens/family.webp" img2="screens/alerts.webp"
              alt="Family Network: Sharma Family with three connected members and their roles"
              alt2="Alert Centre: an approval request and a new family member alert"
              title="Never face it alone"
              points={[
                "Invite family with a one-time code that only works for their verified email.",
                "Choose who can approve requests, and add trusted contacts for emergencies.",
                "One-tap SOS and “Alert my family” on any high-risk result.",
                "Alerts arrive instantly, and as phone notifications even when the app is closed.",
              ]} />
          </div>
        </section>

        {/* Privacy */}
        <Section id="privacy" className="bg-[radial-gradient(45%_40%_at_85%_15%,#DDE1FF_0%,transparent_70%)]" eyebrow="Privacy & trust" title="Built to protect people, not to watch them."
          intro="A safety app should never become the next risk. These are commitments the app is built around, not settings you have to find.">
          <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {PROMISES.map(({ Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-primary-soft text-primary"><Icon className="size-5" strokeWidth={1.8} /></span>
                <div>
                  <h3 className="text-title">{title}</h3>
                  <p className="mt-1.5 text-body leading-6 text-on-surface-variant">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        {/* FAQ */}
        <Section id="faq" eyebrow="Questions" title="Frequently asked" className="bg-[radial-gradient(50%_60%_at_15%_60%,#CCFBF1_0%,transparent_70%),radial-gradient(40%_50%_at_70%_30%,#DDE1FF_0%,transparent_70%)]">
          <div data-liquid="panel" className="glass max-w-3xl divide-y divide-white/70 rounded-[24px]">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-title">
                  {q}
                  <ChevronDown className="size-5 shrink-0 text-on-surface-variant transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-body-lg text-on-surface-variant">{a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* Final CTA */}
        <section className="px-5 py-20 sm:py-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-xl bg-[linear-gradient(135deg,#1E40AF,#00288E)] px-6 py-14 text-center text-white shadow-raised sm:px-12">
            <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-white/5" />
            <div className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-[#0D9488]/25" />
            <div className="relative">
              <span className="mx-auto flex size-16 items-center justify-center rounded-[20px] bg-white shadow-raised"><ShieldMark size={42} /></span>
              <h2 className="mx-auto mt-6 max-w-2xl text-[30px] font-bold leading-tight tracking-[-0.02em] sm:text-[40px]">Set up your family's shield today.</h2>
              <p className="mx-auto mt-4 max-w-xl text-[17px] leading-7 text-white/80">It takes two minutes. Start with yourself, then invite the people you'd want to call before making a big payment.</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <a href={APK_URL} download className="pressable flex h-14 items-center justify-center gap-2.5 rounded-full bg-white px-7 text-[16px] font-semibold text-primary hover:bg-primary-soft">
                  <Download className="size-5" /> Download for Android
                </a>
                <a href={appHref} data-liquid="dark" className="glass-dark glass-sheen pressable relative flex h-14 items-center justify-center gap-2.5 rounded-full px-7 text-[16px] font-semibold text-white">
                  <Globe className="size-5" /> {appLabel}
                </a>
              </div>
              <p className="mt-5 text-label text-white/60">Not on Google Play yet. Android will ask you to allow installing apps from your browser.</p>
            </div>
          </div>
        </section>
      </main>

      {/* Floating glass action bar on phones */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),12px)] md:hidden">
        <div data-liquid="bar" className="glass pointer-events-auto mx-auto flex max-w-sm gap-1.5 rounded-full p-1.5">
          <a href={APK_URL} download className="pressable flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary-container text-label-lg text-white shadow-card">
            <Download className="size-4" /> Get the app
          </a>
          <a href={appHref} className="glass-lens pressable flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-label-lg text-primary">
            <Globe className="size-4" /> {appLabel}
          </a>
        </div>
      </div>

      <footer className="border-t border-surface-high px-5 pb-28 pt-12 md:pb-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 sm:flex-row sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5"><ShieldMark size={28} /><Wordmark className="text-[17px]" /></div>
            <p className="mt-3 text-body text-on-surface-variant">Your family. Your trust. Your digital shield.</p>
            <p className="mt-1 text-body text-on-surface-variant">A prototype for INNOTECH 2026 · AI for Good.</p>
          </div>
          <nav aria-label="Footer" className="flex flex-col gap-2 text-body text-on-surface-variant sm:items-end">
            <a href={appHref} className="hover:text-primary">{appLabel}</a>
            <a href={APK_URL} download className="hover:text-primary">Download for Android</a>
            <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="hover:text-primary">Report cyber fraud (cybercrime.gov.in)</a>
          </nav>
        </div>
        <p className="mx-auto mt-10 max-w-6xl text-label text-outline">
          FamilyShield AI gives AI-assisted guidance, not a guarantee, and is not affiliated with any government agency or bank.
          It does not connect to banks or UPI apps and cannot block payments. If you are being targeted, call 1930.
        </p>
      </footer>
    </div>
  );
}

function Spotlight({ step, title, points, img, alt, img2, alt2, reverse }: {
  step: string; title: string; points: string[]; img: string; alt: string; img2?: string; alt2?: string; reverse?: boolean;
}) {
  return (
    <div className={cn("mt-16 grid items-center gap-12 lg:mt-20 lg:grid-cols-2 lg:gap-20", reverse && "lg:[&>*:first-child]:order-2")}>
      <div>
        <span className="flex size-10 items-center justify-center rounded-full bg-primary-container font-mono text-[15px] font-semibold text-white">{step}</span>
        <h3 className="mt-5 text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">{title}</h3>
        <ul className="mt-6 space-y-4">
          {points.map((p) => (
            <li key={p} className="flex gap-3 text-body-lg text-on-surface-variant">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Check className="size-3.5" strokeWidth={3} /></span>
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="relative flex justify-center gap-4 rounded-xl bg-[radial-gradient(circle_at_50%_40%,#EFEFFF,transparent_70%)] py-4">
        <Phone src={img} alt={alt} className={cn("w-[62%] max-w-[290px]", img2 && "w-[47%] -rotate-2")} />
        {img2 && <Phone src={img2} alt={alt2 ?? ""} className="mt-14 w-[47%] max-w-[290px] rotate-2" />}
      </div>
    </div>
  );
}


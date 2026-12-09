import { useState } from "react";
import { Check, Globe, Loader2 } from "lucide-react";
import { Sheet } from "./ui/Sheet";
import { LANGUAGES, LANG_CODES, REVIEWED, getLanguage, setLanguage, t, useLanguage, type LangCode } from "../i18n";
import { backend } from "../services";
import { cn } from "../lib/cn";

/**
 * One-tap language switching. Saves on this device right away and to the profile (so AI results,
 * the assistant and push alerts follow it on every device). A failed profile save keeps the local choice.
 */
export function LanguageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const current = useLanguage();
  const [busy, setBusy] = useState<LangCode | null>(null);
  const choose = async (code: LangCode) => {
    if (code === getLanguage()) return onClose();
    setBusy(code);
    try { await backend.profile.update({ preferred_language: code }); } catch { /* offline: device setting still applies */ }
    await setLanguage(code); // remounts the app in the new language
  };
  return (
    <Sheet open={open} onClose={onClose} title={t("lang.title")}>
      <p className="text-body text-on-surface-variant">{t("lang.subtitle")}</p>
      <ul className="mt-4 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t("lang.title")}>
        {LANG_CODES.map((code) => {
          const l = LANGUAGES[code];
          const on = code === current;
          return (
            <li key={code}>
              <button role="radio" aria-checked={on} onClick={() => void choose(code)} disabled={busy !== null}
                data-liquid="button" lang={code} dir={l.rtl ? "rtl" : "ltr"}
                className={cn("glass pressable relative flex min-h-[64px] w-full flex-col items-start justify-center rounded-[20px] px-4 py-2.5 text-start transition-[box-shadow,transform] duration-300 ease-[var(--ease-spring)]",
                  on && "ring-2 ring-primary shadow-raised")}>
                <span className="text-title leading-tight">{l.native}</span>
                <span className="flex items-center gap-1.5 text-label text-on-surface-variant" dir="ltr">
                  {l.english}
                  {!REVIEWED.includes(code) && <span className="rounded-full bg-white/70 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-primary">{t("lang.beta")}</span>}
                </span>
                <span className="absolute end-3 top-3">
                  {busy === code ? <Loader2 className="size-4 animate-spin text-primary" />
                    : on ? <span className="flex size-5 items-center justify-center rounded-full bg-primary text-white"><Check className="size-3.5" strokeWidth={3} /></span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex items-start gap-2 text-label text-on-surface-variant"><Globe className="mt-0.5 size-4 shrink-0" /> {t("lang.aiNote")}</p>
    </Sheet>
  );
}

/** Glass globe button that opens the picker; shows the current language's short native name. */
export function LanguageButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const code = useLanguage();
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={`${t("lang.title")}: ${LANGUAGES[code].english}`} data-liquid="button"
        className={cn("glass relative flex h-11 items-center gap-1.5 rounded-full px-3 transition-transform duration-300 ease-[var(--ease-spring)] active:scale-110", className)}>
        <Globe className="size-[20px] text-on-surface" strokeWidth={1.75} />
        <span className="text-label-lg uppercase text-on-surface">{code === "kok" ? "KOK" : code}</span>
      </button>
      <LanguageSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

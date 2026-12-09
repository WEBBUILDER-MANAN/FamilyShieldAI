import { useSyncExternalStore } from "react";
import { LANGUAGES, isLang, type LangCode } from "../../supabase/functions/_shared/languages";
import en, { type Dict, type Key } from "./locales/en";

export { LANGUAGES, LANG_CODES, type LangCode } from "../../supabase/functions/_shared/languages";
export type { Key };

/** English and Hindi are fully reviewed; the other 13 are marked Beta in the picker. */
export const REVIEWED: LangCode[] = ["en", "hi"];

const loaders = import.meta.glob<{ default: Partial<Dict> }>("./locales/*.ts");
const STORE = "fs.lang";
let lang: LangCode = (() => {
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORE); } catch { /* no storage */ }
  if (isLang(saved)) return saved;
  const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase().split("-")[0] : "en";
  return isLang(nav) ? nav : "en";
})();
let dict: Partial<Dict> = {};
const listeners = new Set<() => void>();

function applyDocument() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = LANGUAGES[lang].rtl ? "rtl" : "ltr";
}

async function load(code: LangCode): Promise<Partial<Dict>> {
  if (code === "en") return {};
  const loader = loaders[`./locales/${code}.ts`];
  return loader ? (await loader()).default : {};
}

/** Loads the saved language before the first render. */
export async function initI18n() {
  dict = await load(lang);
  applyDocument();
}

export async function setLanguage(code: LangCode) {
  if (code === lang) return;
  dict = await load(code);
  lang = code;
  try { localStorage.setItem(STORE, code); } catch { /* storage blocked: the choice lasts this session */ }
  applyDocument();
  listeners.forEach((l) => l());
}

export const getLanguage = () => lang;
export const hasSavedLanguage = () => { try { return isLang(localStorage.getItem(STORE)); } catch { return false; } };

/** Translate a key; {name} placeholders are filled from vars. Falls back to English. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  let s = dict[key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export function useLanguage(): LangCode {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => lang, () => lang);
}

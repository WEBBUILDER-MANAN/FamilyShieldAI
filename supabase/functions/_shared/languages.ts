// The 15 languages FamilyShield supports. Shared by the app (UI, speech) and the Edge Functions (AI output).
// Pure TypeScript.

export const LANGUAGES = {
  en: { english: "English", native: "English", script: "Latin", rtl: false, speech: "en-IN" },
  hi: { english: "Hindi", native: "हिन्दी", script: "Devanagari", rtl: false, speech: "hi-IN" },
  bn: { english: "Bengali", native: "বাংলা", script: "Bengali", rtl: false, speech: "bn-IN" },
  ta: { english: "Tamil", native: "தமிழ்", script: "Tamil", rtl: false, speech: "ta-IN" },
  te: { english: "Telugu", native: "తెలుగు", script: "Telugu", rtl: false, speech: "te-IN" },
  mr: { english: "Marathi", native: "मराठी", script: "Devanagari", rtl: false, speech: "mr-IN" },
  gu: { english: "Gujarati", native: "ગુજરાતી", script: "Gujarati", rtl: false, speech: "gu-IN" },
  kn: { english: "Kannada", native: "ಕನ್ನಡ", script: "Kannada", rtl: false, speech: "kn-IN" },
  ml: { english: "Malayalam", native: "മലയാളം", script: "Malayalam", rtl: false, speech: "ml-IN" },
  pa: { english: "Punjabi", native: "ਪੰਜਾਬੀ", script: "Gurmukhi", rtl: false, speech: "pa-IN" },
  or: { english: "Odia", native: "ଓଡ଼ିଆ", script: "Odia", rtl: false, speech: "or-IN" },
  as: { english: "Assamese", native: "অসমীয়া", script: "Bengali-Assamese", rtl: false, speech: "as-IN" },
  ur: { english: "Urdu", native: "اردو", script: "Perso-Arabic (Nastaliq)", rtl: true, speech: "ur-IN" },
  ks: { english: "Kashmiri", native: "کٲشُر", script: "Perso-Arabic", rtl: true, speech: "ks-IN" },
  kok: { english: "Konkani", native: "कोंकणी", script: "Devanagari", rtl: false, speech: "kok-IN" },
} as const;

export type LangCode = keyof typeof LANGUAGES;
export const LANG_CODES = Object.keys(LANGUAGES) as LangCode[];

export function isLang(v: unknown): v is LangCode {
  return typeof v === "string" && v in LANGUAGES;
}

/** Instruction appended to AI prompts so results come back in the user's language. */
export function languageRule(code: LangCode | null | undefined): string {
  if (!code || code === "en") {
    return "OUTPUT LANGUAGE: Write summary, explanation, indicator labels, recommended actions and limitations in simple English.";
  }
  const l = LANGUAGES[code];
  return `OUTPUT LANGUAGE: The user reads ${l.english} (${l.native}, ${l.script} script). Write summary, explanation, ` +
    `indicator labels, recommended actions and limitations in simple, everyday ${l.english} in the ${l.script} script, ` +
    `as a caring family member would speak, not formal or literary language. Keep each "evidence" quote exactly as it ` +
    `appears in the original content (do not translate quotes). Phone numbers, 1930, cybercrime.gov.in, UPI, OTP and PIN ` +
    `may stay as they are. Enum fields (risk_level, confidence, category, severity) stay in English.`;
}

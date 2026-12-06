/**
 * Offline keyword pattern check. This is NOT AI and produces no risk verdict.
 * It is shown only when the AI service is unavailable (offline / demo mode),
 * labelled "Offline pattern check", so a user still gets basic guidance.
 */
export interface PatternMatch {
  id: string;
  label: string;
  advice: string;
  evidence: string;
}

const RULES: { id: string; label: string; advice: string; re: RegExp }[] = [
  { id: "authority", label: "Mentions a government or police agency",
    advice: "Real agencies do not contact you over WhatsApp or video calls to settle cases.",
    re: /\b(cbi|ed|enforcement directorate|police|cyber ?cell|customs|narcotics|ncb|trai|rbi|income ?tax|supreme court|high court|crime branch|mumbai police|delhi police)\b/i },
  { id: "arrest", label: "Arrest or legal threat",
    advice: "There is no such thing as a 'digital arrest' in Indian law.",
    re: /\b(digital(ly)? arrest|arrest warrant|warrant|fir\b|case (is )?registered|money laundering|illegal parcel|drugs? (found|in))/i },
  { id: "urgency", label: "Pressure to act immediately",
    advice: "Scammers create panic so you don't stop to verify. Take your time.",
    re: /\b(immediately|urgent(ly)?|within (\d+|one|two) (hours?|minutes?)|last warning|final notice|today itself|right now|blocked today)\b/i },
  { id: "secrecy", label: "Asks you to keep it secret",
    advice: "Being told not to tell family is a classic scam sign. Tell someone you trust.",
    re: /\b(do not (tell|inform|share)|don'?t tell|keep (this|it) (secret|confidential)|stay on (the )?(video )?call|do not disconnect)\b/i },
  { id: "payment", label: "Asks for a payment or transfer",
    advice: "Never pay 'verification', 'security deposit' or 'fine' amounts to strangers.",
    re: /(₹|rs\.?|inr)\s?\d|\b(transfer|deposit|pay(ment)?|send money|refundable|security amount|verification fee|upi|gpay|phonepe|paytm)\b/i },
  { id: "credentials", label: "Asks for OTP, PIN or identity details",
    advice: "Never share OTPs, UPI PINs, CVV, passwords or Aadhaar/PAN with anyone who contacts you.",
    re: /\b(otp|one time password|upi pin|\bpin\b|cvv|password|aadhaa?r|pan card|kyc|bank details|account number)\b/i },
  { id: "link", label: "Contains a link or app download",
    advice: "Don't open links or install APK files from unknown senders.",
    re: /(https?:\/\/|www\.|bit\.ly|tinyurl|\.apk\b|[a-z0-9-]+\.(xyz|top|click|link|info|online|site)\b)/i },
];

export function patternCheck(text: string): PatternMatch[] {
  const out: PatternMatch[] = [];
  for (const r of RULES) {
    const m = text.match(r.re);
    if (m && m.index !== undefined) {
      const start = Math.max(0, m.index - 30);
      const end = Math.min(text.length, m.index + m[0].length + 30);
      out.push({ id: r.id, label: r.label, advice: r.advice,
        evidence: (start > 0 ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ").trim() + (end < text.length ? "…" : "") });
    }
  }
  return out;
}

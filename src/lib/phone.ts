/**
 * Phone numbers for Call Shield. Must stay identical to android/.../callshield/PhoneNumbers.java:
 * E.164 with India as the default country, matched by the SHA-256 hex of that string.
 */
export function toE164(raw: string): string | null {
  const s = raw.trim();
  const plus = s.startsWith("+");
  const digits = s.replace(/[^0-9]/g, "");
  if (!digits) return null;
  let e164: string;
  if (plus) e164 = `+${digits}`;
  else if (digits.startsWith("00")) e164 = `+${digits.slice(2)}`;
  else if (digits.length === 10 && digits[0] >= "6") e164 = `+91${digits}`;
  else if (digits.length === 11 && digits.startsWith("0")) e164 = `+91${digits.slice(1)}`;
  else if (digits.length === 12 && digits.startsWith("91")) e164 = `+${digits}`;
  else return null;
  return /^\+[1-9][0-9]{6,14}$/.test(e164) ? e164 : null;
}

export function prettyNumber(e164: string): string {
  return e164.startsWith("+91") && e164.length === 13 ? `+91 ${e164.slice(3, 8)} ${e164.slice(8)}` : e164;
}

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const SCAM_CATEGORIES = [
  { value: "digital_arrest", label: "Fake police / CBI / “digital arrest”" },
  { value: "impersonation", label: "Pretending to be someone (relative, official)" },
  { value: "kyc_bank", label: "Fake bank, KYC or card call" },
  { value: "investment", label: "Investment or trading scam" },
  { value: "job", label: "Fake job or task offer" },
  { value: "sextortion", label: "Blackmail or threatening video call" },
  { value: "other", label: "Other scam" },
] as const;
export type ScamCategory = (typeof SCAM_CATEGORIES)[number]["value"];
export const categoryLabel = (c: string) => SCAM_CATEGORIES.find((x) => x.value === c)?.label ?? "Scam";

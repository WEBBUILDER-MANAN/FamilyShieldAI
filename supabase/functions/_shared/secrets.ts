// Detects secrets a user should never share (OTP, UPI PIN, card number, Aadhaar) so they can be masked
// before text leaves the server for the AI. Pure TS: unit-tested from the app.

const CARD = /\b(?:\d[ -]?){13,19}\b/g;
const AADHAAR = /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g;
const OTP_CONTEXT = /\b(otp|one[- ]time|pin|cvv|password|passcode|mpin|upi pin)\b[^0-9]{0,20}(\d{4,8})\b/gi;

export interface MaskResult { text: string; found: ("card" | "aadhaar" | "otp_pin")[] }

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export function maskSecrets(input: string): MaskResult {
  const found = new Set<MaskResult["found"][number]>();
  let text = input.replace(OTP_CONTEXT, (m, _w, num: string) => {
    found.add("otp_pin");
    return m.replace(num, "[hidden]");
  });
  text = text.replace(CARD, (m) => {
    const digits = m.replace(/\D/g, "");
    if (digits.length >= 13 && luhn(digits)) { found.add("card"); return "[card number hidden]"; }
    return m;
  });
  text = text.replace(AADHAAR, () => { found.add("aadhaar"); return "[Aadhaar number hidden]"; });
  return { text, found: [...found] };
}

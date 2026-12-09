import { describe, expect, it } from "vitest";
import { maskSecrets } from "../../supabase/functions/_shared/secrets";

describe("maskSecrets", () => {
  it("hides OTPs and PINs given with context", () => {
    const r = maskSecrets("He asked for my OTP 482913 and my UPI PIN is 4321");
    expect(r.text).not.toContain("482913");
    expect(r.text).not.toContain("4321");
    expect(r.found).toContain("otp_pin");
  });
  it("hides valid card numbers but not random long numbers", () => {
    expect(maskSecrets("card 4111 1111 1111 1111").found).toContain("card");
    expect(maskSecrets("order 1234567890123").found).not.toContain("card");
  });
  it("hides Aadhaar-shaped numbers", () => {
    const r = maskSecrets("my aadhaar 2345 6789 0123");
    expect(r.text).toContain("[Aadhaar number hidden]");
  });
  it("leaves ordinary questions alone", () => {
    const r = maskSecrets("Is a call from CBI about a parcel real?");
    expect(r.found).toEqual([]);
    expect(r.text).toBe("Is a call from CBI about a parcel real?");
  });
});

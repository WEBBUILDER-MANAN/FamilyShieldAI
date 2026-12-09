import { describe, expect, it } from "vitest";
import { detectKind, runChecks, scoreFindings, registrableDomain } from "../../supabase/functions/_shared/linkRules";

const ids = (raw: string) => runChecks(raw).findings.map((f) => f.id);
const level = (raw: string) => scoreFindings(runChecks(raw).findings).level;

describe("detectKind", () => {
  it("tells inputs apart", () => {
    expect(detectKind("upi://pay?pa=a@ybl")).toBe("upi_payment");
    expect(detectKind("https://example.com")).toBe("url");
    expect(detectKind("sbi-kyc-update.xyz/login")).toBe("url");
    expect(detectKind("ramesh@okaxis")).toBe("upi_id");
    expect(detectKind("help@gmail.com")).toBe("email");
    expect(detectKind("+91 98765 43210")).toBe("phone");
    expect(detectKind("hello there")).toBe("text");
  });
});

describe("links", () => {
  it("flags bank look-alikes and cheap TLDs as high risk", () => {
    expect(ids("http://sbi-kyc-update.xyz/login")).toEqual(expect.arrayContaining(["brand_SBI", "tld", "http"]));
    expect(level("http://sbi-kyc-update.xyz/login")).toBe("high");
  });
  it("leaves official sites alone", () => {
    expect(level("https://www.onlinesbi.sbi/")).toBe("low");
    expect(level("https://www.incometax.gov.in/iec/foportal/")).toBe("low");
    expect(level("https://www.hdfcbank.com/personal")).toBe("low");
    expect(level("https://www.google.com/maps")).toBe("low");
  });
  it("does not confuse ordinary words with brand names", () => {
    expect(ids("https://www.trainman.in/")).not.toContain("brand_TRAI");
  });
  it("catches APK downloads, IP hosts, look-alike letters and fake government names", () => {
    expect(ids("https://example.com/app/PMKisan.apk")).toContain("apk");
    expect(ids("http://103.21.4.9/kyc")).toContain("ip");
    expect(ids("https://xn--sbi-xyz.com")).toContain("punycode");
    expect(ids("https://incometax-gov-refund.in/claim")).toEqual(expect.arrayContaining(["fake_gov"]));
    expect(ids("javascript:alert(1)")).toContain("scheme");
  });
  it("warns about shorteners", () => {
    expect(ids("https://bit.ly/3xyz")).toContain("shortener");
  });
  it("computes registrable domains", () => {
    expect(registrableDomain("a.b.example.co.in")).toBe("example.co.in");
    expect(registrableDomain("www.sbi.bank.in")).toBe("sbi.bank.in");
    expect(registrableDomain("login.example.com")).toBe("example.com");
  });
});

describe("UPI", () => {
  it("reads a payment QR and flags fake police payees", () => {
    const c = runChecks("upi://pay?pa=cbi.verification@ybl&pn=CBI%20Mumbai&am=185000&tn=security%20deposit");
    expect(c.upiId).toBe("cbi.verification@ybl");
    expect(c.facts.find((f) => f.label === "Amount")?.value).toBe("₹185000");
    expect(c.findings.map((f) => f.id)).toEqual(expect.arrayContaining(["vpa_official", "amount", "pays_out"]));
    expect(scoreFindings(c.findings).level).toBe("high");
  });
  it("keeps an ordinary shop QR low risk", () => {
    expect(level("upi://pay?pa=sharmagrocery@okaxis&pn=Sharma%20Grocery")).toBe("low");
  });
  it("flags collect requests and unknown handles", () => {
    expect(ids("upi://collect?pa=x@ybl&am=500")).toContain("collect");
    expect(ids("refund.kyc@fakebank")).toEqual(expect.arrayContaining(["vpa_handle", "vpa_bait"]));
  });
});

describe("phone and email", () => {
  it("normalises Indian numbers and warns on foreign numbers", () => {
    expect(runChecks("098765 43210").phone).toBe("+919876543210");
    expect(ids("+44 7700 900123")).toContain("international");
    expect(ids("1800 1234 567")).toContain("tollfree");
  });
  it("flags official-sounding free email addresses", () => {
    expect(ids("sbi.kyc.helpdesk@gmail.com")).toContain("free_official");
    expect(ids("friend@gmail.com")).toEqual([]);
  });
});

describe("server facts", () => {
  it("flags a brand-new domain and keeps old ones clean", async () => {
    const { addDomainAge } = await import("../../supabase/functions/_shared/linkRules");
    const now = new Date("2026-12-09T00:00:00Z");
    const fresh = addDomainAge(runChecks("https://parcel-help.in/track"), new Date("2026-12-01T00:00:00Z"), now);
    expect(fresh.findings.some((f) => f.id === "new_domain")).toBe(true);
    const old = addDomainAge(runChecks("https://parcel-help.in/track"), new Date("2015-01-01T00:00:00Z"), now);
    expect(old.findings.some((f) => f.id.endsWith("_domain"))).toBe(false);
  });
  it("community reports raise the risk", async () => {
    const { addCommunity, ruleBasedResult } = await import("../../supabase/functions/_shared/linkRules");
    const c = addCommunity(runChecks("shop.owner@okaxis"), { reports: 4, family_reported: false, category: "digital_arrest" });
    const r = ruleBasedResult(c);
    expect(r.risk_level).toBe("high");
    expect(r.indicators[0].evidence).toContain("4 different users");
  });
  it("rule-only result never claims a clean item is safe", async () => {
    const { ruleBasedResult } = await import("../../supabase/functions/_shared/linkRules");
    const r = ruleBasedResult(runChecks("https://www.sbi.co.in"));
    expect(r.risk_level).toBe("low");
    expect(r.summary).toContain("does not prove");
  });
});

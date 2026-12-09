// Rule-based checks for links, QR payloads, UPI IDs/payment requests, phone numbers and email addresses.
// Pure TypeScript (no Deno or browser APIs beyond URL), shared by the app (instant / offline checks)
// and the check-link Edge Function (which adds domain age, community reports and an AI explanation).
// These are warning signs, not verdicts: a clean result never proves something is safe.

import type { AnalysisResult } from "./normalize.ts";

export type CheckKind = "url" | "upi_payment" | "upi_id" | "phone" | "email" | "text";
export type FindingSeverity = "low" | "medium" | "high";

export interface Finding {
  id: string;
  label: string;
  severity: FindingSeverity;
  detail: string;
}

export interface LinkCheck {
  kind: CheckKind;
  /** Normalised value, e.g. a cleaned URL, a lower-case UPI ID or an E.164 number. */
  value: string;
  /** What we read out of the input, shown to the user. */
  facts: { label: string; value: string }[];
  findings: Finding[];
  /** Registrable domain for URLs and email addresses (for domain-age lookups). */
  domain?: string;
  /** UPI ID for UPI payloads (for community-report lookups). */
  upiId?: string;
  /** E.164 phone number (for community-report lookups). */
  phone?: string;
}

/* ------------------------------------------------------------------ detection */

const UPI_ID_RE = /^[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9.-]{1,63}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export function detectKind(raw: string): CheckKind {
  const s = raw.trim();
  if (/^upi:\/\//i.test(s)) return "upi_payment";
  if (/^(https?:\/\/|www\.)/i.test(s) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s) && !s.includes("@")) return "url";
  if (/^mailto:/i.test(s)) return "email";
  if (EMAIL_RE.test(s)) return "email"; // has a dot-TLD after @, e.g. name@gmail.com
  if (UPI_ID_RE.test(s)) return "upi_id"; // name@okaxis (no TLD)
  if (/^tel:/i.test(s) || /^[+()\d\s-]{7,20}$/.test(s)) return "phone";
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return "url"; // other schemes (javascript:, intent:, …) are judged as links
  return "text";
}

/* ------------------------------------------------------------------ domains */

const MULTI_SUFFIXES = new Set([
  "co.in", "gov.in", "nic.in", "org.in", "net.in", "ac.in", "edu.in", "res.in", "bank.in", "firm.in", "gen.in", "ind.in",
  "co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "net.au", "gov.au", "co.nz", "com.sg", "com.my", "co.za", "com.br",
]);

/** Best-effort registrable domain ("eTLD+1") for common suffixes; good enough for look-alike checks. */
export function registrableDomain(host: string): string {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":")) return h;
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  const last2 = parts.slice(-2).join(".");
  return MULTI_SUFFIXES.has(last2) ? parts.slice(-3).join(".") : last2;
}

// Names scammers borrow, with the official domains we know of. A look-alike that is not one of these is flagged.
// India's banks are moving to ".bank.in" addresses (RBI), so those count as official too.
const BRANDS: { name: string; words: string[]; official: string[] }[] = [
  { name: "SBI", words: ["sbi", "yono", "onlinesbi"], official: ["sbi.co.in", "onlinesbi.sbi", "sbi", "sbi.bank.in", "sbicard.com", "sbi.co.in"] },
  { name: "HDFC Bank", words: ["hdfc", "hdfcbank", "hdfcnetbanking"], official: ["hdfcbank.com", "hdfc.bank.in", "hdfc.com", "hdfclife.com", "hdfcergo.com"] },
  { name: "ICICI Bank", words: ["icici"], official: ["icicibank.com", "icici.bank.in", "iciciprulife.com", "icicilombard.com"] },
  { name: "Axis Bank", words: ["axisbank"], official: ["axisbank.com", "axis.bank.in"] },
  { name: "Kotak", words: ["kotak"], official: ["kotak.com", "kotak.bank.in", "kotaksecurities.com"] },
  { name: "PNB", words: ["pnb", "punjabnational"], official: ["pnbindia.in", "pnb.bank.in", "netpnb.com"] },
  { name: "Bank of Baroda", words: ["bankofbaroda"], official: ["bankofbaroda.in", "bankofbaroda.bank.in", "bobibanking.com"] },
  { name: "Paytm", words: ["paytm"], official: ["paytm.com", "paytm.in", "paytmbank.com", "paytmmoney.com"] },
  { name: "PhonePe", words: ["phonepe"], official: ["phonepe.com"] },
  { name: "Google Pay", words: ["googlepay", "gpay"], official: ["google.com", "pay.google.com"] },
  { name: "NPCI / UPI", words: ["npci", "bhim"], official: ["npci.org.in", "bhimupi.org.in"] },
  { name: "RBI", words: ["rbi", "reservebank"], official: ["rbi.org.in"] },
  { name: "UIDAI / Aadhaar", words: ["uidai", "aadhaar", "aadhar"], official: ["uidai.gov.in"] },
  { name: "Income Tax Department", words: ["incometax", "itrefund"], official: ["incometax.gov.in", "incometaxindia.gov.in"] },
  { name: "EPFO", words: ["epfo", "epfindia"], official: ["epfindia.gov.in", "epfo.gov.in"] },
  { name: "IRCTC", words: ["irctc"], official: ["irctc.co.in", "irctc.com"] },
  { name: "India Post", words: ["indiapost", "speedpost"], official: ["indiapost.gov.in"] },
  { name: "TRAI", words: ["trai"], official: ["trai.gov.in"] },
  { name: "CBI", words: ["cbi"], official: ["cbi.gov.in"] },
  { name: "Cyber Crime portal", words: ["cybercrime"], official: ["cybercrime.gov.in"] },
  { name: "Amazon", words: ["amazon"], official: ["amazon.in", "amazon.com", "amazonpay.in"] },
  { name: "Flipkart", words: ["flipkart"], official: ["flipkart.com"] },
  { name: "Airtel", words: ["airtel"], official: ["airtel.in", "airtel.com"] },
  { name: "Jio", words: ["jio"], official: ["jio.com", "jiomart.com", "jiocinema.com"] },
  { name: "BSNL", words: ["bsnl"], official: ["bsnl.co.in", "bsnl.in"] },
  { name: "Blue Dart", words: ["bluedart"], official: ["bluedart.com"] },
  { name: "FedEx", words: ["fedex"], official: ["fedex.com"] },
  { name: "DHL", words: ["dhl"], official: ["dhl.com", "dhl.co.in"] },
  { name: "WhatsApp", words: ["whatsapp"], official: ["whatsapp.com", "whatsapp.net", "wa.me"] },
];

const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.ly", "is.gd", "cutt.ly", "rb.gy", "shorturl.at", "goo.gl", "ow.ly", "s.id", "rebrand.ly",
  "tiny.cc", "shorte.st", "bitly.com", "v.gd", "qr.ae", "lnkd.in", "t.co", "surl.li", "shorturl.asia", "u.to", "clck.ru",
]);
const RISKY_TLDS = new Set([
  "xyz", "top", "club", "online", "site", "icu", "buzz", "live", "cfd", "sbs", "rest", "click", "link", "work", "support",
  "loan", "win", "bid", "gq", "tk", "ml", "ga", "cf", "monster", "cyou", "quest", "bond", "lol", "mom", "vip", "shop", "store",
]);
const LURE_WORDS = ["kyc", "verify", "verification", "update", "login", "signin", "secure", "account", "blocked", "suspend",
  "refund", "reward", "cashback", "prize", "lottery", "kbc", "bonus", "free", "claim", "otp", "pan-card", "pancard", "electricity", "challan", "parcel", "customs"];

const f = (id: string, severity: FindingSeverity, label: string, detail: string): Finding => ({ id, severity, label, detail });

/* ------------------------------------------------------------------ URL */

export function checkUrl(raw: string): LinkCheck {
  let s = raw.trim();
  if (/^www\./i.test(s) || (!/^[a-z][a-z0-9+.-]*:/i.test(s))) s = `https://${s}`;
  const findings: Finding[] = [];
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return { kind: "url", value: raw.trim(), facts: [], findings: [f("unreadable", "medium", "This link could not be read", "It isn't a normal web address. Don't open it.")] };
  }
  const scheme = url.protocol.replace(":", "").toLowerCase();
  if (!["http", "https"].includes(scheme)) {
    findings.push(f("scheme", "high", `Unusual link type “${scheme}:”`,
      "This isn't a normal web page link. It can try to run code or open another app. Don't open it."));
    return { kind: "url", value: url.href.slice(0, 500), facts: [{ label: "Link type", value: scheme }], findings };
  }
  const host = url.hostname.toLowerCase();
  const domain = registrableDomain(host);
  const tld = host.split(".").pop() ?? "";
  const facts = [{ label: "Website", value: host }, { label: "Main domain", value: domain }];
  const full = `${host}${url.pathname}${url.search}`.toLowerCase();

  if (scheme === "http") findings.push(f("http", "low", "Not a secure (https) link", "Anything you type on this page can be read by others on the network. Never enter passwords, card numbers or OTPs on it."));
  if (url.username || url.password) {
    findings.push(f("userinfo", "high", "The real website is hidden after an “@”", `Everything before the “@” is decoration. This link actually goes to ${host}.`));
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) {
    findings.push(f("ip", "high", "Uses a bare number instead of a website name", "Real banks and government sites use proper names, not numeric addresses."));
  }
  if (host.split(".").some((l) => l.startsWith("xn--"))) {
    findings.push(f("punycode", "high", "Uses look-alike letters", "The name contains special characters that can imitate a real website (for example a Cyrillic “а” instead of “a”)."));
  }
  if (SHORTENERS.has(domain) || SHORTENERS.has(host)) {
    findings.push(f("shortener", "medium", "Shortened link hides where it really goes", `${host} is a link shortener. Banks and government offices don't send shortened links for payments or KYC.`));
  }
  if (RISKY_TLDS.has(tld)) {
    findings.push(f("tld", "medium", `Ends in “.${tld}”`, `Cheap “.${tld}” addresses are often used for short-lived scam sites. Indian banks use .bank.in, .co.in or .com, and government sites end in .gov.in or .nic.in.`));
  }
  const tokens = full.split(/[^a-z0-9]+/).filter(Boolean);
  const mentions = (w: string) => (w.length <= 4 ? tokens.includes(w) : tokens.some((t) => t.includes(w)));
  for (const b of BRANDS) {
    const official = b.official.some((o) => host === o || host.endsWith(`.${o}`));
    if (official) {
      facts.push({ label: "Matches", value: `a known ${b.name} website` });
      break;
    }
    if (b.words.some((w) => mentions(w.replace(/-/g, "")))) {
      findings.push(f(`brand_${b.name}`, "high", `Uses the name “${b.name}” but isn't its website`,
        `${b.name}'s known websites are ${b.official.filter((o) => o.includes(".")).slice(0, 2).join(" and ")}. This link goes to ${domain}.`));
      break;
    }
  }
  if (/(^|[.-])gov([.-]|$)|government|sarkar/.test(host) && !/\.(gov\.in|nic\.in)$/.test(host)) {
    findings.push(f("fake_gov", "high", "Pretends to be a government website", "Indian government websites always end in .gov.in or .nic.in."));
  }
  if (/\.apk($|\?)/i.test(url.pathname) || /\.(exe|scr|bat|msi)($|\?)/i.test(url.pathname)) {
    findings.push(f("apk", "high", "Downloads an app file directly", "Scammers send app files (APK) that let them read your SMS and OTPs or control your phone. Install apps only from the Play Store."));
  }
  const lure = LURE_WORDS.filter((w) => full.includes(w));
  if (lure.length && !findings.some((x) => x.id.startsWith("brand_")) && !facts.some((x) => x.label === "Matches")) {
    findings.push(f("lure", "medium", "Uses bait words", `The link contains “${lure.slice(0, 3).join("”, “")}”, words used in fake KYC, refund and prize messages.`));
  }
  if (host.split(".").length > 4) findings.push(f("subdomains", "low", "Very long website name", "Extra parts in the name can make a fake site look official at a glance. Read the end of the name: that's the real owner."));
  if (url.href.length > 180 || (url.href.match(/%[0-9a-f]{2}/gi)?.length ?? 0) > 8) findings.push(f("obfuscated", "low", "Long or scrambled link", "Very long or encoded links can hide where they lead."));

  return { kind: "url", value: url.href.slice(0, 500), facts, findings, domain };
}

/* ------------------------------------------------------------------ UPI */

// Handles of UPI apps and banks (NPCI's list changes; an unknown handle is a reason to look closer, not proof of fraud).
const UPI_HANDLES = new Set(("okaxis okhdfcbank okicici oksbi ybl ibl axl paytm pthdfc ptsbi ptyes ptaxis upi apl yapl rapl abfspay " +
  "axisbank axisb icici hdfcbank sbi kotak kkbk kmbl idfcbank idfcfirst idfc indus pnb barodampay boi cnrb unionbankofindia uboi " +
  "ubi centralbank cbin federal fbl freecharge jupiteraxis slice ikwik timecosmos waaxis wahdfcbank wasbi waicici airtel " +
  "airtelpaymentsbank jio postbank ippb aubank yesbank yesbankltd yesg ratn rbl dbs hsbc sc citi citigold equitas ujjivan dlb kvb " +
  "tjsb tmb jkb csbpay sib iob idbi mahb psb uco allbank indianbank naviaxis superyes fam mbk tapicici shriramhdfcbank " +
  "pingpay dhani kbl karurvysyabank cub dcb bandhan esaf utbi nsdl yesfam goaxb").split(" "));

const OFFICIAL_SOUNDING = /\b(police|cbi|rbi|customs|court|govt|government|income ?tax|trai|enforcement|ed office|cyber ?cell|narcotics|sebi|uidai|aadhaar)\b/i;
const BAIT_NAME = /(refund|kyc|support|care|helpline|customer|service|reward|cashback|prize|lottery|kbc|bonus|claim|verify|verification|fine|penalty|security ?deposit)/i;

function checkVpa(vpa: string, payeeName = ""): Finding[] {
  const findings: Finding[] = [];
  const [user, handle = ""] = vpa.toLowerCase().split("@");
  if (!UPI_ID_RE.test(vpa)) findings.push(f("vpa_format", "medium", "Not a valid UPI ID format", "A UPI ID looks like name@bank. This one doesn't."));
  else if (!UPI_HANDLES.has(handle)) findings.push(f("vpa_handle", "low", `Unfamiliar UPI app “@${handle}”`, "We don't recognise this bank or app handle. It may be new, or made to look official. Check the name your UPI app shows before paying."));
  if (OFFICIAL_SOUNDING.test(user.replace(/[._-]/g, " ")) || OFFICIAL_SOUNDING.test(payeeName)) {
    findings.push(f("vpa_official", "high", "Claims to be police, a court or a government office", "Government agencies never collect fines, deposits or “verification” money by UPI. This is how digital-arrest scams take money."));
  }
  if (BAIT_NAME.test(user) || BAIT_NAME.test(payeeName)) {
    findings.push(f("vpa_bait", "medium", "Name looks like a refund, KYC or helpline account", "Banks don't ask you to pay a UPI ID to get a refund, finish KYC or reach customer care."));
  }
  return findings;
}

export function checkUpiPayment(raw: string): LinkCheck {
  const s = raw.trim();
  const qIndex = s.indexOf("?");
  const action = s.slice(6, qIndex === -1 ? undefined : qIndex).replace(/^\/+/, "").toLowerCase();
  const params = new URLSearchParams(qIndex === -1 ? "" : s.slice(qIndex + 1));
  const pa = (params.get("pa") ?? "").trim();
  const pn = (params.get("pn") ?? "").trim();
  const am = (params.get("am") ?? "").trim();
  const tn = (params.get("tn") ?? params.get("tr") ?? "").trim();
  const facts = [
    { label: "Pays to", value: pa || "(missing)" },
    ...(pn ? [{ label: "Name shown", value: pn }] : []),
    ...(am ? [{ label: "Amount", value: `₹${am}` }] : []),
    ...(tn ? [{ label: "Note", value: tn.slice(0, 120) }] : []),
  ];
  const findings: Finding[] = [];
  findings.push(f("pays_out", "low", "Scanning this QR sends money", "A UPI QR code can only take money out of your account. You never need to scan a QR or enter your PIN to receive money, a refund or a prize."));
  if (action === "collect" || action === "mandate") findings.push(f("collect", "high", "This is a request to take money from you", "It asks to collect or set up repeated payments. Decline unless you started this payment yourself."));
  if (!pa) findings.push(f("no_payee", "high", "No receiver in this payment request", "A real UPI QR code always contains the receiver's UPI ID."));
  else findings.push(...checkVpa(pa, pn));
  if (am && Number(am) > 0) {
    findings.push(f("amount", Number(am) >= 10000 ? "medium" : "low", `Amount is already filled in (₹${am})`,
      "Shopkeepers' QR codes usually let you type the amount. A preset amount, especially from someone you don't know, deserves a second look."));
  }
  if (BAIT_NAME.test(tn) || OFFICIAL_SOUNDING.test(tn)) findings.push(f("note_bait", "medium", "Payment note uses bait words", `The note says “${tn.slice(0, 60)}”. Refunds, prizes and KYC never need you to pay.`));
  return { kind: "upi_payment", value: s.slice(0, 600), facts, findings, upiId: pa.toLowerCase() || undefined };
}

export function checkUpiId(raw: string): LinkCheck {
  const vpa = raw.trim().toLowerCase();
  return { kind: "upi_id", value: vpa, facts: [{ label: "UPI ID", value: vpa }], findings: checkVpa(vpa), upiId: vpa };
}

/* ------------------------------------------------------------------ phone */

export function checkPhone(raw: string): LinkCheck {
  const digits = raw.replace(/^tel:/i, "").replace(/[^\d+]/g, "");
  let e164 = digits;
  if (/^\d{10}$/.test(digits) && /^[6-9]/.test(digits)) e164 = `+91${digits}`;
  else if (/^0\d{10}$/.test(digits)) e164 = `+91${digits.slice(1)}`;
  else if (/^91\d{10}$/.test(digits)) e164 = `+${digits}`;
  else if (/^00\d{8,15}$/.test(digits)) e164 = `+${digits.slice(2)}`;
  const findings: Finding[] = [];
  const facts: { label: string; value: string }[] = [];
  const local = digits.replace(/^\+?91/, "").replace(/^0/, "");

  if (/^1800\d{6,7}$/.test(local) || /^1860\d{6,7}$/.test(local)) {
    facts.push({ label: "Type", value: "Indian toll-free / service number" });
    findings.push(f("tollfree", "low", "Toll-free number format", "Real companies use numbers like this, but so can scammers who advertise them. Only trust a helpline printed on your card, statement or the company's own website."));
  } else if (/^1600\d{6}$/.test(local)) {
    facts.push({ label: "Type", value: "1600-series service number" });
  } else if (/^140\d{7}$/.test(local)) {
    facts.push({ label: "Type", value: "Promotional / telemarketing series (140)" });
  } else if (e164.startsWith("+91") && /^\+91[6-9]\d{9}$/.test(e164)) {
    facts.push({ label: "Type", value: "Indian mobile number" });
    findings.push(f("mobile_care", "low", "A personal mobile number, not a company helpline", "Fine for friends and family. But if it claims to be a bank, courier, airline or government helpline, that is a warning sign: they use official helpline numbers, not personal mobiles. 'Customer care' numbers from search ads or social media are a common trap."));
  } else if (e164.startsWith("+") && !e164.startsWith("+91")) {
    facts.push({ label: "Type", value: `International number (${e164.slice(0, 4)}…)` });
    findings.push(f("international", "high", "Calls from abroad", "Callers claiming to be Indian police, CBI, TRAI, customs or your bank from a foreign number are almost always scammers."));
  } else {
    facts.push({ label: "Type", value: "Unrecognised number format" });
  }
  return { kind: "phone", value: e164, facts, findings, phone: /^\+[1-9]\d{6,14}$/.test(e164) ? e164 : undefined };
}

/* ------------------------------------------------------------------ email */

const FREE_MAIL = new Set(["gmail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com", "rediffmail.com", "proton.me", "protonmail.com", "icloud.com", "aol.com", "zoho.com", "gmx.com", "yandex.com", "mail.com"]);

export function checkEmail(raw: string): LinkCheck {
  const addr = raw.trim().replace(/^mailto:/i, "").toLowerCase();
  const domain = registrableDomain(addr.split("@")[1] ?? "");
  const findings: Finding[] = [];
  const local = addr.split("@")[0] ?? "";
  if (FREE_MAIL.has(domain) && (OFFICIAL_SOUNDING.test(local.replace(/[._-]/g, " ")) || /bank|sbi|hdfc|icici|axis|kyc|support|helpdesk|hr|recruit/.test(local))) {
    findings.push(f("free_official", "high", "Official-sounding name on a free email address", `Banks, government offices and real employers write from their own domain, not from ${domain}.`));
  }
  const site = checkUrl(`https://${domain}`);
  findings.push(...site.findings.filter((x) => x.id !== "http"));
  return { kind: "email", value: addr, facts: [{ label: "Email domain", value: domain }], findings, domain: FREE_MAIL.has(domain) ? undefined : domain };
}

/* ------------------------------------------------------------------ entry point + scoring */

export function runChecks(raw: string): LinkCheck {
  const kind = detectKind(raw);
  switch (kind) {
    case "url": return checkUrl(raw);
    case "upi_payment": return checkUpiPayment(raw);
    case "upi_id": return checkUpiId(raw);
    case "phone": return checkPhone(raw);
    case "email": return checkEmail(raw);
    default: {
      // Plain text from a QR code: look for links or UPI IDs inside it.
      const link = raw.match(/https?:\/\/\S+|www\.\S+/i)?.[0];
      if (link) return { ...checkUrl(link), kind: "url" };
      return { kind: "text", value: raw.trim().slice(0, 600), facts: [{ label: "Text", value: raw.trim().slice(0, 200) }], findings: [] };
    }
  }
}

const WEIGHT: Record<FindingSeverity, number> = { low: 8, medium: 22, high: 45 };

/** Score 0–100 from findings: the strongest finding counts fully, the rest add a little. */
export function scoreFindings(findings: Finding[]): { score: number; level: "low" | "medium" | "high" } {
  const w = findings.map((x) => WEIGHT[x.severity]).sort((a, b) => b - a);
  const base = w[0] ?? 0;
  const extra = w.slice(1).reduce((s, x) => s + x * 0.35, 0);
  const score = base >= 45 ? 72 + Math.min(26, extra) : base >= 22 ? 40 + Math.min(28, extra) : Math.min(30, 6 + base * 0.5 + extra * 0.5);
  return { score: Math.round(score), level: score >= 70 ? "high" : score >= 35 ? "medium" : "low" };
}

/* ------------------------------------------------------------------ server facts + rule-only verdict */

/** Adds a finding for a recently registered domain (from RDAP). */
export function addDomainAge(check: LinkCheck, registered: Date | null, now = new Date()): LinkCheck {
  if (!registered || !check.domain) return check;
  const days = Math.max(0, Math.floor((now.getTime() - registered.getTime()) / 86_400_000));
  const facts = [...check.facts, { label: "Domain registered", value: `${registered.toISOString().slice(0, 10)} (${days} days ago)` }];
  const findings = [...check.findings];
  if (days < 30) {
    findings.push({ id: "new_domain", label: "Website created very recently", severity: "high",
      detail: `${check.domain} was registered only ${days} day${days === 1 ? "" : "s"} ago. Scam sites are usually days or weeks old.` });
  } else if (days < 180) {
    findings.push({ id: "young_domain", label: "Website is less than six months old", severity: "medium",
      detail: `${check.domain} was registered ${days} days ago. Well-known brands use domains that are years old.` });
  }
  return { ...check, facts, findings };
}

export interface CommunityReports { reports: number; family_reported: boolean; category: string | null }

/** Adds findings from FamilyShield users' reports of the same UPI ID, domain or number. */
export function addCommunity(check: LinkCheck, c: CommunityReports | null): LinkCheck {
  if (!c || c.reports <= 0) return check;
  const what = check.kind === "phone" ? "number" : check.upiId ? "UPI ID" : "website";
  const findings = [...check.findings];
  if (c.family_reported) {
    findings.push({ id: "family_reported", label: `Your family reported this ${what}`, severity: "high",
      detail: `Someone in your family group reported this ${what} as a scam.` });
  }
  findings.push({ id: "community_reports", label: `Reported by ${c.reports} FamilyShield user${c.reports === 1 ? "" : "s"}`,
    severity: c.reports >= 3 ? "high" : "medium",
    detail: `${c.reports} different user${c.reports === 1 ? " has" : "s have"} reported this ${what}${c.category ? ` (mostly as ${c.category.replace(/_/g, " ")})` : ""}.` });
  return { ...check, findings };
}

const KIND_NOUN: Record<CheckKind, string> = {
  url: "link", upi_payment: "payment request", upi_id: "UPI ID", phone: "number", email: "e-mail address", text: "text",
};

const ACTIONS: Record<CheckKind, string[]> = {
  url: ["Do not enter passwords, card details, OTPs or UPI PINs on this site.",
    "Open the official app or type the official website address yourself instead of using the link."],
  upi_payment: ["Only pay people and shops you know. Scanning a QR code is never needed to RECEIVE money.",
    "Police, courts, banks and government departments never ask for payment by UPI to close a case."],
  upi_id: ["Check the name your UPI app shows before paying, and never enter your UPI PIN to receive money.",
    "If you are unsure, call the person or shop on a number you already have."],
  phone: ["Do not call back numbers from SMS, ads or search results for 'customer care'. Use the number on your card or the official app.",
    "Never share an OTP, UPI PIN or screen-sharing access over a call."],
  email: ["Do not open attachments or links in this e-mail unless you were expecting it.",
    "Real government offices and banks use official domains, not Gmail or Yahoo."],
  text: ["If this came with a request for money or personal details, verify through an official channel first."],
};

/** A result built only from the rules (used when the AI is unavailable or in demo mode). */
export function ruleBasedResult(check: LinkCheck): AnalysisResult {
  const { score, level } = scoreFindings(check.findings);
  const noun = KIND_NOUN[check.kind];
  const summary = level === "high"
    ? `This ${noun} shows strong warning signs of a scam. Do not pay or share any details.`
    : level === "medium"
    ? `This ${noun} has some warning signs. Verify it through an official channel before you trust it.`
    : check.findings.length
    ? `Only minor warning signs were found for this ${noun}. That does not prove it is safe.`
    : `No warning signs were found for this ${noun}. That does not prove it is safe.`;
  return {
    risk_level: level,
    risk_score: score,
    confidence: check.findings.some((f) => f.severity === "high") ? "medium" : "low",
    summary,
    indicators: check.findings.map((f) => ({
      label: f.label,
      category: f.id.startsWith("community") || f.id === "family_reported" ? "other"
        : check.kind === "upi_payment" || check.kind === "upi_id" ? "payment_demand"
        : check.kind === "phone" ? "fake_customer_care" : check.kind === "email" ? "phishing" : "suspicious_link",
      evidence: f.detail,
      severity: f.severity,
    })),
    manipulation_indicators: [],
    explanation: check.findings.length
      ? `FamilyShield's fixed rules found ${check.findings.length} warning sign${check.findings.length === 1 ? "" : "s"}. The AI explanation was not used for this result.`
      : "FamilyShield's fixed rules found no warning signs. The AI explanation was not used for this result.",
    recommended_actions: [...ACTIONS[check.kind], "If you lost money, call 1930 or report at cybercrime.gov.in at once."],
    limitations: ["Rule-based check only: it looks for known warning signs and cannot see the website or account itself. A clean result does not prove something is safe."],
    transcript: null,
    detected_language: null,
  };
}

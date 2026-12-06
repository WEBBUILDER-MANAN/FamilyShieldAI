import { describe, expect, it } from "vitest";
import { normalizeResult, STANDARD_LIMITATIONS } from "../../supabase/functions/_shared/normalize";
import { validateMediaFile } from "./files";
import { patternCheck } from "./patterns";
import { formatINR } from "./format";

const base = { summary: "s", explanation: "e", confidence: "high", recommended_actions: ["a"], limitations: [] };
const ind = (evidence = "quote") => ({ label: "Impersonation", category: "impersonation", evidence, severity: "high" });

describe("normalizeResult (AI rules)", () => {
  it("reconciles level with score bands", () => {
    expect(normalizeResult({ ...base, risk_level: "low", risk_score: 85, indicators: [ind()] }, "message").risk_level).toBe("high");
    expect(normalizeResult({ ...base, risk_level: "high", risk_score: 40, indicators: [ind()] }, "message").risk_level).toBe("medium");
  });
  it("downgrades HIGH without evidence to uncertain", () => {
    const r = normalizeResult({ ...base, risk_level: "high", risk_score: 90, indicators: [ind("")] }, "message");
    expect(r.risk_level).toBe("uncertain");
    expect(r.risk_score).toBeLessThanOrEqual(69);
  });
  it("never returns HIGH for low-confidence media", () => {
    const r = normalizeResult({ ...base, confidence: "low", risk_level: "high", risk_score: 92, indicators: [ind()], manipulation_indicators: [], transcript: "x" }, "audio");
    expect(r.risk_level).toBe("uncertain");
  });
  it("always appends standard limitations and clamps scores", () => {
    const r = normalizeResult({ ...base, risk_level: "low", risk_score: 140, indicators: [ind()], manipulation_indicators: [], transcript: "" }, "video");
    expect(r.risk_score).toBe(100);
    for (const l of STANDARD_LIMITATIONS.video) expect(r.limitations).toContain(l);
    expect(r.transcript).toBeNull();
  });
  it("rejects malformed output instead of inventing a result", () => {
    expect(() => normalizeResult({ risk_score: 50 }, "message")).toThrow();
    expect(() => normalizeResult("nope", "message")).toThrow();
    expect(() => normalizeResult({ ...base, risk_score: "abc" }, "message")).toThrow();
  });
  it("drops manipulation indicators for messages", () => {
    expect(normalizeResult({ ...base, risk_level: "low", risk_score: 5, indicators: [], manipulation_indicators: [ind()] }, "message").manipulation_indicators).toEqual([]);
  });
});

describe("validateMediaFile", () => {
  it("accepts supported audio via extension when mime is missing", () => {
    expect(validateMediaFile({ name: "call.m4a", size: 1000, type: "" }, "audio")).toMatchObject({ ok: true, mime: "audio/mp4" });
  });
  it("rejects oversize and unsupported files", () => {
    expect(validateMediaFile({ name: "a.mp3", size: 25 * 1048576, type: "audio/mpeg" }, "audio").ok).toBe(false);
    expect(validateMediaFile({ name: "a.exe", size: 10, type: "application/x-msdownload" }, "audio").ok).toBe(false);
    expect(validateMediaFile({ name: "clip.mp4", size: 10, type: "video/mp4" }, "audio").ok).toBe(false);
  });
  it("treats .webm as video in the video picker", () => {
    expect(validateMediaFile({ name: "v.webm", size: 10, type: "audio/webm" }, "video")).toMatchObject({ ok: true, mime: "video/webm" });
  });
});

describe("patternCheck (offline, non-AI)", () => {
  it("finds digital-arrest signals", () => {
    const ids = patternCheck("CBI officer: you are under digital arrest. Do not tell your family. Transfer Rs 50000 immediately.").map((m) => m.id);
    expect(ids).toEqual(expect.arrayContaining(["authority", "arrest", "secrecy", "payment", "urgency"]));
  });
  it("finds nothing in an ordinary message", () => {
    expect(patternCheck("Reached office safely, will call in the evening.")).toEqual([]);
  });
});

it("formats rupees in Indian grouping", () => {
  expect(formatINR(185000)).toBe("₹1,85,000");
});

import { initials } from "./format";
it("builds initials ignoring bracketed labels", () => {
  expect(initials("Priya Sharma (demo)")).toBe("PS");
  expect(initials("Rahul (son)")).toBe("R");
});

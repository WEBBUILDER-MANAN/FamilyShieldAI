import { describe, expect, it } from "vitest";
import { safetyScore } from "./safetyScore";

const base = { hasFamily: true, members: 2, emergencyContacts: 1, pushEnabled: true, callShieldOn: true, appCheck: { at: 1000, score: 100 }, highRiskScansLast7d: 0, unreadHighAlerts: 0, now: 2000 };

describe("safetyScore", () => {
  it("is 100 when everything is set up", () => expect(safetyScore(base).score).toBe(100));
  it("leaves out items that aren't available (web)", () => {
    const r = safetyScore({ ...base, pushEnabled: null, callShieldOn: null, appCheck: undefined });
    expect(r.items.map((i) => i.id)).toEqual(["family", "member", "contact", "recent"]);
    expect(r.score).toBe(100);
  });
  it("drops for missing setup and recent high-risk items", () => {
    const r = safetyScore({ ...base, members: 1, highRiskScansLast7d: 1, appCheck: null });
    expect(r.score).toBeLessThan(70);
    expect(r.items.find((i) => i.id === "member")?.done).toBe(false);
  });
});

// Family Safety Score: a transparent guide to how well this account is set up, not a measure of being scammed.
// Every point comes from a visible item with a link to fix it. Pure (unit-tested); inputs come from the dashboard.

export interface ScoreInput {
  hasFamily: boolean;
  members: number;
  emergencyContacts: number;
  pushEnabled: boolean | null;   // null: not available here (web / demo)
  callShieldOn: boolean | null;  // null: not available here
  appCheck: { at: number; score: number } | null | undefined; // undefined: not available here
  highRiskScansLast7d: number;
  unreadHighAlerts: number;
  now?: number;
}

export interface ScoreItem { id: string; label: string; points: number; max: number; done: boolean; fix?: { to: string; label: string } }

export function safetyScore(i: ScoreInput): { score: number; items: ScoreItem[] } {
  const now = i.now ?? Date.now();
  const items: ScoreItem[] = [
    { id: "family", label: "Family circle created", max: 15, points: i.hasFamily ? 15 : 0, done: i.hasFamily, fix: { to: "/family", label: "Create" } },
    { id: "member", label: "A trusted family member joined", max: 15, points: i.members > 1 ? 15 : 0, done: i.members > 1, fix: { to: "/family", label: "Invite" } },
    { id: "contact", label: "Emergency contact added", max: 10, points: i.emergencyContacts > 0 ? 10 : 0, done: i.emergencyContacts > 0, fix: { to: "/family?tab=contacts", label: "Add" } },
  ];
  if (i.pushEnabled !== null) {
    items.push({ id: "push", label: "Alerts reach this phone", max: 10, points: i.pushEnabled ? 10 : 0, done: i.pushEnabled, fix: { to: "/settings", label: "Turn on" } });
  }
  if (i.callShieldOn !== null) {
    items.push({ id: "calls", label: "Call Shield warns about scam calls", max: 15, points: i.callShieldOn ? 15 : 0, done: i.callShieldOn, fix: { to: "/calls", label: "Turn on" } });
  }
  if (i.appCheck !== undefined) {
    const fresh = i.appCheck && now - i.appCheck.at < 30 * 86_400_000;
    const pts = fresh ? Math.round((i.appCheck!.score / 100) * 15) : 0;
    items.push({
      id: "apps", label: fresh ? `Apps checked (phone ${i.appCheck!.score}/100)` : "Apps checked in the last 30 days",
      max: 15, points: pts, done: Boolean(fresh) && i.appCheck!.score >= 90, fix: { to: "/apps", label: fresh ? "Review" : "Check" },
    });
  }
  const recentRisk = i.highRiskScansLast7d + i.unreadHighAlerts;
  items.push({
    id: "recent", label: recentRisk ? `${recentRisk} high-risk item${recentRisk === 1 ? "" : "s"} this week` : "No unhandled high-risk items this week",
    max: 20, points: Math.max(0, 20 - recentRisk * 10), done: recentRisk === 0, fix: recentRisk ? { to: i.unreadHighAlerts ? "/alerts" : "/history", label: "Review" } : undefined,
  });
  const max = items.reduce((s, x) => s + x.max, 0);
  const got = items.reduce((s, x) => s + x.points, 0);
  return { score: Math.round((got / max) * 100), items };
}

import type {
  Alert, ApprovalEvent, CircuitRequest, FamilyInvitation, FamilyMember, FamilyState, Preferences, Profile,
  ScanRecord, SessionUser, TrustedContact,
} from "../types";
import { BackendError, type Backend } from "./backend";
import { ruleBasedResult, runChecks } from "../../supabase/functions/_shared/linkRules";

/**
 * DEMO MODE — explicitly labelled in the UI with a persistent banner.
 * Everything is stored only in this device's localStorage. Simulated family members are named "(demo)".
 * AI analysis is NOT available here and is never simulated.
 */
const KEY = "familyshield-demo-v1";
const ME = "00000000-0000-4000-8000-000000000001";
const DEMO_APPROVER = "00000000-0000-4000-8000-0000000000a1";
const DEMO_MEMBER = "00000000-0000-4000-8000-0000000000a2";

interface DemoDB {
  user: (SessionUser & { password: string }) | null;
  signedIn: boolean;
  profile: Profile | null;
  prefs: Preferences;
  family: { group: FamilyState["group"]; members: FamilyMember[]; invitations: FamilyInvitation[] } | null;
  contacts: TrustedContact[];
  scans: ScanRecord[];
  alerts: Alert[];
  requests: CircuitRequest[];
  history: (ApprovalEvent & { request_id: string })[];
}

const defaultPrefs: Preferences = {
  notify_scam_alerts: true, notify_family_alerts: true, notify_circuit_breaker: true, share_high_risk_with_family: true,
  store_scan_excerpts: true, retain_media: false, large_text: false, media_consent_at: null,
};

const empty = (): DemoDB => ({
  user: null, signedIn: false, profile: null, prefs: { ...defaultPrefs }, family: null, contacts: [], scans: [], alerts: [], requests: [], history: [],
});

function load(): DemoDB {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}

const listeners = new Set<() => void>();
function save(db: DemoDB) {
  localStorage.setItem(KEY, JSON.stringify(db));
  listeners.forEach((l) => setTimeout(l, 0));
}

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

function nameOf(db: DemoDB, userId: string) {
  if (userId === ME) return db.profile?.full_name || "You";
  return db.family?.members.find((m) => m.user_id === userId)?.full_name ?? "Family member";
}

export function createDemoBackend(): Backend {
  const authListeners = new Set<(u: SessionUser | null, e?: string) => void>();
  const emitAuth = (u: SessionUser | null, e: string) => authListeners.forEach((l) => l(u, e));
  const db = () => {
    const d = load();
    if (!d.signedIn || !d.user) throw new BackendError("Please sign in.", "unauthorized");
    return d;
  };

  return {
    mode: "demo",
    aiAvailable: false,

    auth: {
      async getUser() {
        const d = load();
        return d.signedIn && d.user ? { id: d.user.id, email: d.user.email } : null;
      },
      onChange(cb) {
        authListeners.add(cb);
        return () => authListeners.delete(cb);
      },
      async signUp(email, password, fullName) {
        await wait();
        const d = empty();
        d.user = { id: ME, email: email.toLowerCase(), password };
        d.signedIn = true;
        d.profile = { id: ME, full_name: fullName, phone: null, preferred_language: "en", created_at: now() };
        d.alerts = [{
          id: id(), kind: "system", severity: "info", title: "Welcome to FamilyShield AI (demo mode)",
          body: "You are exploring an on-device demonstration. Data stays on this phone. Connect the online service to enable AI analysis and real family invitations.",
          related_id: null, sender_id: null, read_at: null, created_at: now(),
        }];
        save(d);
        emitAuth({ id: ME, email: d.user.email }, "SIGNED_IN");
        return { needsConfirmation: false };
      },
      async signIn(email, password) {
        await wait();
        const d = load();
        if (!d.user || d.user.email !== email.toLowerCase() || d.user.password !== password) {
          throw new BackendError("Email or password is incorrect. In demo mode, create an account first.");
        }
        d.signedIn = true;
        save(d);
        emitAuth({ id: d.user.id, email: d.user.email }, "SIGNED_IN");
      },
      async sendPasswordReset() {
        await wait();
        throw new BackendError("Password reset emails need the online service. In demo mode you can simply create a new demo account.");
      },
      async updatePassword(password) {
        const d = db();
        d.user!.password = password;
        save(d);
      },
      async signOut() {
        const d = load();
        d.signedIn = false;
        save(d);
        emitAuth(null, "SIGNED_OUT");
      },
      async deleteAccount() {
        localStorage.removeItem(KEY);
        emitAuth(null, "SIGNED_OUT");
      },
    },

    profile: {
      async get() {
        return db().profile!;
      },
      async update(patch) {
        const d = db();
        d.profile = { ...d.profile!, ...patch };
        save(d);
        return d.profile;
      },
    },

    preferences: {
      async get() {
        return db().prefs;
      },
      async update(patch) {
        const d = db();
        d.prefs = { ...d.prefs, ...patch };
        save(d);
        return d.prefs;
      },
    },

    scans: {
      async list() {
        return db().scans;
      },
      async get(sid) {
        return db().scans.find((s) => s.id === sid) ?? null;
      },
      async remove(sid) {
        const d = db();
        d.scans = d.scans.filter((s) => s.id !== sid);
        save(d);
      },
      async removeAll() {
        const d = db();
        d.scans = [];
        save(d);
      },
      async analyzeMessage() {
        throw new BackendError("AI analysis needs the online FamilyShield service. Demo mode never invents AI results.", "ai_unavailable");
      },
      async analyzeMedia() {
        throw new BackendError("Photo, document, audio and video analysis need the online FamilyShield service. Demo mode never invents AI results.", "ai_unavailable");
      },
      // The fixed rules run on the device, so link checks work in demo mode — without domain age, reports or AI.
      async checkLink(text) {
        const d = db();
        const check = runChecks(text);
        const result = ruleBasedResult(check);
        const scan: ScanRecord = {
          id: id(), scan_type: "link", input_excerpt: d.prefs.store_scan_excerpts ? check.value.slice(0, 600) : null, file_name: null,
          risk_level: result.risk_level, risk_score: result.risk_score, result, model: "rules", created_at: now(),
        };
        d.scans.unshift(scan);
        save(d);
        return { scan, result, saved: true, check, aiUsed: false,
          aiNote: "Demo mode: FamilyShield's rules ran on this device. Domain age, community reports and the AI explanation need the online service." };
      },
    },

    language: {
      async translate() {
        throw new BackendError("Translation needs the online FamilyShield service. Demo mode never invents AI results.", "ai_unavailable");
      },
      async transcribe() {
        throw new BackendError("Speech-to-text needs the online FamilyShield service. Demo mode never invents AI results.", "ai_unavailable");
      },
    },

    assistant: {
      async ask() {
        throw new BackendError("The Family Safety Assistant needs the online FamilyShield service. Demo mode never invents AI answers.", "ai_unavailable");
      },
    },

    entities: {
      async report(kind, value, category, note) {
        const v = value.trim().toLowerCase();
        if (kind === "upi" && !/^[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9.-]{1,63}$/.test(v)) throw new BackendError("Enter a UPI ID like name@bank");
        const list = JSON.parse(localStorage.getItem("fs.demo.entities") ?? "[]");
        list.unshift({ id: id(), kind, value: v, category, note, created_at: now() });
        localStorage.setItem("fs.demo.entities", JSON.stringify(list.slice(0, 50)));
      },
      async myReports() { return JSON.parse(localStorage.getItem("fs.demo.entities") ?? "[]"); },
      async removeReport(rid) {
        const list = JSON.parse(localStorage.getItem("fs.demo.entities") ?? "[]").filter((r: { id: string }) => r.id !== rid);
        localStorage.setItem("fs.demo.entities", JSON.stringify(list));
      },
    },

    family: {
      async get() {
        const d = db();
        if (!d.family) return null;
        return { ...d.family, invitations: d.family.invitations.filter((i) => i.status === "pending"), isOwner: true };
      },
      async create(name) {
        await wait();
        const d = db();
        const gid = id();
        const mk = (user_id: string, full_name: string, relationship: string, role: FamilyMember["role"], can: boolean): FamilyMember =>
          ({ id: id(), group_id: gid, user_id, full_name, relationship, role, can_approve_requests: can, phone: null, created_at: now() });
        d.family = {
          group: { id: gid, name, owner_id: ME, created_at: now() },
          members: [
            mk(ME, d.profile?.full_name || "You", "Self", "owner", true),
            mk(DEMO_APPROVER, "Priya Sharma (demo)", "Daughter", "guardian", true),
            mk(DEMO_MEMBER, "Ramesh Sharma (demo)", "Father", "member", false),
          ],
          invitations: [],
        };
        save(d);
      },
      async invite({ email, relationship, role, canApprove }) {
        await wait();
        const d = db();
        if (!d.family) throw new BackendError("Create a family first.");
        const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        const bytes = crypto.getRandomValues(new Uint8Array(8));
        const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
        const inv: FamilyInvitation = {
          id: id(), invitee_email: email.toLowerCase(), relationship, role, can_approve_requests: canApprove, status: "pending",
          expires_at: new Date(Date.now() + 7 * 86400000).toISOString(), created_at: now(),
        };
        d.family.invitations.unshift(inv);
        save(d);
        return { invitation_id: inv.id, code, expires_at: inv.expires_at };
      },
      async revokeInvitation(iid) {
        const d = db();
        const inv = d.family?.invitations.find((i) => i.id === iid);
        if (inv) inv.status = "revoked";
        save(d);
      },
      async acceptInvitation() {
        throw new BackendError("Joining another family requires the online service — invitations are verified on the server.");
      },
      async updateMember(mid, { relationship, role, canApprove }) {
        const d = db();
        const m = d.family?.members.find((x) => x.id === mid);
        if (!m) throw new BackendError("Member not found");
        Object.assign(m, { relationship, role: m.role === "owner" ? "owner" : role, can_approve_requests: canApprove });
        save(d);
      },
      async removeMember(mid) {
        const d = db();
        const m = d.family?.members.find((x) => x.id === mid);
        if (!m || m.role === "owner") throw new BackendError("The owner cannot be removed.");
        d.family!.members = d.family!.members.filter((x) => x.id !== mid);
        d.requests.filter((r) => r.status === "pending" && r.approver_id === m.user_id)
          .forEach((r) => Object.assign(r, { status: "cancelled", decision_note: "Approver left the family", decided_at: now() }));
        save(d);
      },
      async deleteGroup() {
        const d = db();
        d.family = null;
        save(d);
      },
      async notify({ title }) {
        await wait();
        const d = db();
        const n = (d.family?.members.length ?? 1) - 1;
        d.alerts.unshift({
          id: id(), kind: "system", severity: "info", title: "Demo: family alert simulated",
          body: `In the online version, “${title}” would now appear on ${n} family member${n === 1 ? "" : "s"}' phones.`,
          related_id: null, sender_id: null, read_at: null, created_at: now(),
        });
        save(d);
        return n;
      },
    },

    contacts: {
      async list() {
        return db().contacts;
      },
      async add(c) {
        const d = db();
        d.contacts.push({ ...c, id: id() });
        save(d);
      },
      async update(cid, c) {
        const d = db();
        d.contacts = d.contacts.map((x) => (x.id === cid ? { ...c, id: cid } : x));
        save(d);
      },
      async remove(cid) {
        const d = db();
        d.contacts = d.contacts.filter((x) => x.id !== cid);
        save(d);
      },
    },

    calls: {
      // Demo mode keeps reports on this device only; there is no shared list to match calls against.
      async report(numberE164, category, note) {
        const list = JSON.parse(localStorage.getItem("fs.demo.reports") ?? "[]");
        list.unshift({ id: crypto.randomUUID(), number_e164: numberE164, category, note, created_at: new Date().toISOString() });
        localStorage.setItem("fs.demo.reports", JSON.stringify(list.slice(0, 50)));
      },
      async myReports() { return JSON.parse(localStorage.getItem("fs.demo.reports") ?? "[]"); },
      async removeReport(id) {
        const list = JSON.parse(localStorage.getItem("fs.demo.reports") ?? "[]").filter((r: { id: string }) => r.id !== id);
        localStorage.setItem("fs.demo.reports", JSON.stringify(list));
      },
      async numberList() { return []; },
    },

    live: {
      async analyzeSegment() { throw new BackendError("Live AI analysis needs the FamilyShield cloud (not available in demo mode).", "ai_unavailable"); },
      async saveMeeting() { return null; },
    },

    push: {
      // Demo mode has no server to send notifications from.
      async register() { throw new BackendError("Notifications need the FamilyShield cloud (not available in demo mode)."); },
      async unregister() { /* nothing registered */ },
    },

    alerts: {
      async list() {
        return db().alerts;
      },
      async get(aid) {
        return db().alerts.find((a) => a.id === aid) ?? null;
      },
      async markRead(aid) {
        const d = db();
        const a = d.alerts.find((x) => x.id === aid);
        if (a && !a.read_at) a.read_at = now();
        save(d);
      },
      async markAllRead() {
        const d = db();
        d.alerts.forEach((a) => (a.read_at ??= now()));
        save(d);
      },
      async remove(aid) {
        const d = db();
        d.alerts = d.alerts.filter((a) => a.id !== aid);
        save(d);
      },
      async createSelf({ kind, severity, title, body, relatedId }) {
        const d = db();
        d.alerts.unshift({ id: id(), kind, severity, title, body, related_id: relatedId ?? null, sender_id: null, read_at: null, created_at: now() });
        save(d);
      },
      subscribe(cb) {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
    },

    circuit: {
      async list() {
        return db().requests;
      },
      async get(rid) {
        const d = db();
        const request = d.requests.find((r) => r.id === rid);
        if (!request) return null;
        return { request, history: d.history.filter((h) => h.request_id === rid) };
      },
      async create(input) {
        await wait(400);
        const d = db();
        const approver = d.family?.members.find((m) => m.user_id === input.approver_id && m.can_approve_requests && m.user_id !== ME);
        if (!approver) throw new BackendError("Choose a trusted family member who is allowed to approve requests.");
        const rid = id();
        d.requests.unshift({
          id: rid, requester_id: ME, approver_id: approver.user_id, requester_name: nameOf(d, ME), approver_name: approver.full_name,
          amount: input.amount, payee_label: input.payee_label, reason: input.reason, pressure_flags: input.pressure_flags,
          status: "pending", decision_note: null, decided_at: null, created_at: now(),
        });
        d.history.push({ id: id(), request_id: rid, action: "created", actor_name: nameOf(d, ME), note: null, created_at: now() });
        save(d);
        return rid;
      },
      async decide(rid, decision, note) {
        await wait(300);
        const d = db();
        const r = d.requests.find((x) => x.id === rid);
        if (!r || r.status !== "pending") throw new BackendError("This request is no longer pending.");
        Object.assign(r, { status: decision, decision_note: note || null, decided_at: now() });
        d.history.push({ id: id(), request_id: rid, action: decision, actor_name: r.approver_name, note: note || null, created_at: now() });
        if (d.prefs.notify_circuit_breaker) d.alerts.unshift({
          id: id(), kind: "circuit_breaker", severity: decision === "approved" ? "info" : "medium",
          title: decision === "approved" ? "Request approved" : "Request declined — please pause",
          body: note || (decision === "approved" ? "Your family member approved this simulated payment." : "Your family member asked you not to proceed. Talk to them before paying anyone."),
          related_id: rid, sender_id: r.approver_id, sender_name: r.approver_name, read_at: null, created_at: now(),
        });
        save(d);
      },
      async cancel(rid) {
        const d = db();
        const r = d.requests.find((x) => x.id === rid);
        if (!r || r.status !== "pending") throw new BackendError("Request cannot be cancelled.");
        Object.assign(r, { status: "cancelled", decided_at: now() });
        d.history.push({ id: id(), request_id: rid, action: "cancelled", actor_name: nameOf(d, ME), note: null, created_at: now() });
        save(d);
      },
      subscribe(cb) {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
    },
  };
}

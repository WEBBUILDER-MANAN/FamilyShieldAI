import { Capacitor } from "@capacitor/core";
import { getLanguage } from "../i18n";
import { FunctionsHttpError, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Alert, AnalysisOutcome, ApprovalEvent, CircuitRequest, FamilyInvitation, FamilyMember, FamilyState,
  InvitationCode, Preferences, Profile, ScanRecord, SessionUser, TrustedContact, LinkOutcome, AssistantReply, EntityReport,
} from "../types";
import { validateMediaFile } from "../lib/files";
import { BackendError, PUSH_TOKEN_KEY, type Backend } from "./backend";

const PREF_COLS = "notify_scam_alerts,notify_family_alerts,notify_circuit_breaker,share_high_risk_with_family,store_scan_excerpts,retain_media,large_text,media_consent_at";
const INVITE_COLS = "id,invitee_email,relationship,role,can_approve_requests,status,expires_at,created_at";

/** Turns PostgREST / RPC / function errors into short user-facing messages. */
function fail(error: { message?: string } | null | undefined, fallback = "Something went wrong. Please try again."): never {
  const msg = error?.message ?? "";
  if (/fetch|network|Failed to fetch|NetworkError/i.test(msg)) throw new BackendError("You appear to be offline. Check your connection and try again.", "offline");
  if (/JWT|not authenticated/i.test(msg)) throw new BackendError("Your session has expired. Please sign in again.", "unauthorized");
  // Our RPCs raise friendly messages; pass them through, hide raw SQL errors.
  if (msg && !/violates|syntax|relation|column|permission denied|duplicate key/i.test(msg)) throw new BackendError(msg);
  throw new BackendError(fallback);
}

/** Every AI call carries the user's current UI language, so results come back in it. */
async function invoke<T>(sb: SupabaseClient, name: string, body: Record<string, unknown> | FormData): Promise<T> {
  if (body instanceof FormData) { if (!body.has("language")) body.append("language", getLanguage()); }
  else body = { language: getLanguage(), ...body };
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      throw new BackendError(payload?.error?.message ?? "The service returned an error.", payload?.error?.code ?? "error");
    }
    fail(error, "Could not reach the analysis service. Check your connection.");
  }
  return data as T;
}

export function createSupabaseBackend(sb: SupabaseClient): Backend {
  let cachedUser: SessionUser | null = null;
  const uid = async () => {
    if (cachedUser) return cachedUser.id;
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new BackendError("Please sign in.", "unauthorized");
    return data.session.user.id;
  };
  const toUser = (u: { id: string; email?: string } | null | undefined): SessionUser | null =>
    u ? { id: u.id, email: u.email ?? "" } : null;

  return {
    mode: "supabase",
    aiAvailable: true,

    auth: {
      async getUser() {
        const { data } = await sb.auth.getSession();
        cachedUser = toUser(data.session?.user);
        return cachedUser;
      },
      onChange(cb) {
        const { data } = sb.auth.onAuthStateChange((event, session) => {
          cachedUser = toUser(session?.user);
          cb(cachedUser, event);
        });
        return () => data.subscription.unsubscribe();
      },
      async signUp(email, password, fullName) {
        const { data, error } = await sb.auth.signUp({
          email, password,
          options: { data: { full_name: fullName }, emailRedirectTo: Capacitor.isNativePlatform() ? undefined : window.location.origin },
        });
        if (error) fail(error);
        return { needsConfirmation: !data.session };
      },
      async signIn(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          if (/invalid login/i.test(error.message)) throw new BackendError("Email or password is incorrect.");
          if (/not confirmed/i.test(error.message)) throw new BackendError("Please confirm your email first — check your inbox.");
          fail(error);
        }
      },
      async sendPasswordReset(email) {
        const redirectTo = Capacitor.isNativePlatform() ? "in.familyshield.app://auth/reset" : `${window.location.origin}/auth/reset`;
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) fail(error);
      },
      async updatePassword(password) {
        const { error } = await sb.auth.updateUser({ password });
        if (error) fail(error);
      },
      async signOut() {
        // Stop pushes for this account on this phone before the session ends.
        const token = localStorage.getItem(PUSH_TOKEN_KEY);
        if (token) {
          await sb.rpc("unregister_push_device", { p_token: token }).then(() => undefined, () => undefined);
          localStorage.removeItem(PUSH_TOKEN_KEY);
        }
        await sb.auth.signOut();
        cachedUser = null;
      },
      async deleteAccount() {
        await invoke(sb, "delete-account", { confirm: "DELETE" });
        await sb.auth.signOut();
      },
    },

    profile: {
      async get() {
        const { data, error } = await sb.from("profiles").select("id,full_name,phone,preferred_language,created_at").eq("id", await uid()).single();
        if (error) fail(error);
        return data as Profile;
      },
      async update(patch) {
        const { data, error } = await sb.from("profiles").update(patch).eq("id", await uid()).select("id,full_name,phone,preferred_language,created_at").single();
        if (error) fail(error, "Could not save your profile. Check the phone number format.");
        return data as Profile;
      },
    },

    preferences: {
      async get() {
        const { data, error } = await sb.from("user_preferences").select(PREF_COLS).eq("user_id", await uid()).single();
        if (error) fail(error);
        return data as Preferences;
      },
      async update(patch) {
        const { data, error } = await sb.from("user_preferences").update(patch).eq("user_id", await uid()).select(PREF_COLS).single();
        if (error) fail(error);
        return data as Preferences;
      },
    },

    scans: {
      async list(limit = 100) {
        const { data, error } = await sb.from("scan_history").select("*").order("created_at", { ascending: false }).limit(limit);
        if (error) fail(error);
        return data as ScanRecord[];
      },
      async get(id) {
        const { data, error } = await sb.from("scan_history").select("*").eq("id", id).maybeSingle();
        if (error) fail(error);
        return data as ScanRecord | null;
      },
      async remove(id) {
        const { error } = await sb.from("scan_history").delete().eq("id", id);
        if (error) fail(error);
      },
      async removeAll() {
        const { error } = await sb.from("scan_history").delete().eq("user_id", await uid());
        if (error) fail(error);
      },
      analyzeMessage(text, source) {
        return invoke<AnalysisOutcome>(sb, "analyze-message", { text, source });
      },
      async analyzeMedia(file, kind, onStage) {
        const check = validateMediaFile(file, kind);
        if (!check.ok) throw new BackendError(check.error!, "invalid_file");
        const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        const path = `${await uid()}/${crypto.randomUUID()}.${ext}`;
        onStage("uploading");
        const { error: upErr } = await sb.storage.from("scan-media").upload(path, file, { contentType: check.mime, upsert: false });
        if (upErr) fail(upErr, "Upload failed. Please check your connection and try again.");
        onStage("analysing");
        try {
          const out = await invoke<AnalysisOutcome>(sb, "analyze-media", {
            path, mediaType: kind, mimeType: check.mime, consent: true, fileName: file.name,
          });
          onStage("saving");
          return out;
        } catch (e) {
          await sb.storage.from("scan-media").remove([path]).catch(() => undefined);
          throw e;
        }
      },
      checkLink(text, source) {
        return invoke<LinkOutcome>(sb, "check-link", { text, source });
      },
    },

    assistant: {
      ask(messages) {
        return invoke<AssistantReply>(sb, "assistant", { messages: messages.map((m) => ({ role: m.role, text: m.text })) });
      },
    },

    language: {
      async translate(text) {
        const out = await invoke<{ translation: string; source_language: string; masked: string[] | boolean }>(sb, "language-tools", { action: "translate", text });
        return { ...out, masked: Array.isArray(out.masked) ? out.masked : [] };
      },
      transcribe(audio) {
        const form = new FormData();
        const ext = (audio.type.split("/")[1] ?? "webm").split(";")[0];
        form.append("audio", audio, `speech.${ext}`);
        return invoke<{ text: string; language: string }>(sb, "language-tools", form);
      },
    },

    entities: {
      async report(kind, value, category, note) {
        const { error } = await sb.rpc("report_scam_entity", { p_kind: kind, p_value: value, p_category: category, p_note: note });
        if (error) fail(error, "Could not send the report.");
      },
      async myReports() {
        const { data, error } = await sb.from("scam_entity_reports").select("id,kind,value,category,note,created_at")
          .eq("reporter_id", await uid()).order("created_at", { ascending: false });
        if (error) fail(error);
        return (data ?? []) as EntityReport[];
      },
      async removeReport(id) {
        const { error } = await sb.from("scam_entity_reports").delete().eq("id", id);
        if (error) fail(error);
      },
    },

    family: {
      async get() {
        const me = await uid();
        const { data: mine, error } = await sb.from("family_members").select("group_id").eq("user_id", me).limit(1).maybeSingle();
        if (error) fail(error);
        if (!mine) return null;
        const [{ data: group, error: gErr }, { data: rows, error: mErr }] = await Promise.all([
          sb.from("family_groups").select("id,name,owner_id,created_at").eq("id", mine.group_id).single(),
          sb.from("family_members").select("id,group_id,user_id,role,relationship,can_approve_requests,created_at,profiles(full_name,phone)")
            .eq("group_id", mine.group_id).order("created_at"),
        ]);
        if (gErr) fail(gErr);
        if (mErr) fail(mErr);
        const isOwner = group!.owner_id === me;
        let invitations: FamilyInvitation[] = [];
        if (isOwner) {
          const { data: inv } = await sb.from("family_invitations").select(INVITE_COLS).eq("group_id", mine.group_id)
            .eq("status", "pending").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
          invitations = (inv ?? []) as FamilyInvitation[];
        }
        const members: FamilyMember[] = (rows ?? []).map((r: Record<string, unknown>) => {
          const p = (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles) as { full_name?: string; phone?: string } | null;
          return { ...(r as unknown as FamilyMember), full_name: p?.full_name || "Family member", phone: p?.phone ?? null };
        });
        return { group: group!, members, invitations, isOwner } satisfies FamilyState;
      },
      async create(name) {
        const { error } = await sb.rpc("create_family_group", { p_name: name });
        if (error) fail(error);
      },
      async invite({ email, relationship, role, canApprove }) {
        const fam = await this.get();
        if (!fam) throw new BackendError("Create a family first.");
        const { data, error } = await sb.rpc("create_family_invitation", {
          p_group: fam.group.id, p_email: email, p_relationship: relationship, p_role: role, p_can_approve: canApprove,
        });
        if (error) fail(error);
        return (Array.isArray(data) ? data[0] : data) as InvitationCode;
      },
      async revokeInvitation(id) {
        const { error } = await sb.rpc("revoke_family_invitation", { p_invitation: id });
        if (error) fail(error);
      },
      async acceptInvitation(code) {
        const { error } = await sb.rpc("accept_family_invitation", { p_code: code });
        if (error) fail(error);
      },
      async updateMember(id, { relationship, role, canApprove }) {
        const { error } = await sb.rpc("update_family_member", { p_member: id, p_relationship: relationship, p_role: role, p_can_approve: canApprove });
        if (error) fail(error);
      },
      async removeMember(id) {
        const { error } = await sb.rpc("remove_family_member", { p_member: id });
        if (error) fail(error);
      },
      async deleteGroup(id) {
        const { error } = await sb.rpc("delete_family_group", { p_group: id });
        if (error) fail(error);
      },
      async notify({ kind, severity, title, body, relatedId }) {
        const { data, error } = await sb.rpc("notify_family", { p_kind: kind, p_severity: severity, p_title: title, p_body: body, p_related: relatedId ?? null });
        if (error) fail(error);
        return data as number;
      },
    },

    contacts: {
      async list() {
        const { data, error } = await sb.from("trusted_contacts").select("id,name,phone,relationship,is_emergency_contact").order("created_at");
        if (error) fail(error);
        return data as TrustedContact[];
      },
      async add(c) {
        const { error } = await sb.from("trusted_contacts").insert({ ...c, owner_id: await uid() });
        if (error) fail(error, "Could not save contact. Check the phone number.");
      },
      async update(id, c) {
        const { error } = await sb.from("trusted_contacts").update(c).eq("id", id);
        if (error) fail(error, "Could not save contact. Check the phone number.");
      },
      async remove(id) {
        const { error } = await sb.from("trusted_contacts").delete().eq("id", id);
        if (error) fail(error);
      },
    },

    calls: {
      async report(numberE164, category, note) {
        const { error } = await sb.rpc("report_scam_number", { p_number: numberE164, p_category: category, p_note: note });
        if (error) fail(error, "Could not report this number.");
      },
      async myReports() {
        const { data, error } = await sb.from("scam_number_reports").select("id,number_e164,category,note,created_at")
          .eq("reporter_id", await uid()).order("created_at", { ascending: false });
        if (error) fail(error);
        return data ?? [];
      },
      async removeReport(id) {
        const { error } = await sb.from("scam_number_reports").delete().eq("id", id);
        if (error) fail(error);
      },
      async numberList() {
        const { data, error } = await sb.rpc("scam_number_list");
        if (error) fail(error, "Could not download the scam number list.");
        return data ?? [];
      },
    },

    live: {
      async analyzeSegment(segment, ctx) {
        const form = new FormData();
        form.append("segment", segment, `segment-${ctx.seq}.webm`);
        form.append("consent", "true");
        form.append("seq", String(ctx.seq));
        form.append("notes", ctx.notes);
        form.append("score", String(ctx.score));
        form.append("prior_evidence", String(ctx.priorEvidence));
        form.append("language", getLanguage());
        const { data, error } = await sb.functions.invoke("analyze-live", { body: form });
        if (error) {
          if (error instanceof FunctionsHttpError) {
            const payload = await error.context.json().catch(() => null);
            throw new BackendError(payload?.error?.message ?? "The live analysis service returned an error.", payload?.error?.code ?? "error");
          }
          fail(error, "Could not reach the analysis service. Check your connection.");
        }
        return data;
      },
      async saveMeeting({ title, result }) {
        const { data, error } = await sb.from("scan_history").insert({
          user_id: await uid(), scan_type: "meeting", file_name: title.slice(0, 200),
          risk_level: result.risk_level, risk_score: result.risk_score, result, model: "gemini (live)",
        }).select("*").single();
        if (error) fail(error, "Could not save the meeting summary.");
        return data;
      },
    },

    push: {
      async register(token) {
        const { error } = await sb.rpc("register_push_device", { p_token: token, p_platform: "android" });
        if (error) fail(error, "Could not turn on notifications.");
      },
      async unregister(token) {
        const { error } = await sb.rpc("unregister_push_device", { p_token: token });
        if (error) fail(error, "Could not turn off notifications.");
      },
    },

    alerts: {
      async list() {
        const { data, error } = await sb.from("alerts").select("*, sender:profiles!alerts_sender_id_fkey(full_name)")
          .order("created_at", { ascending: false }).limit(200);
        if (error) fail(error);
        return (data ?? []).map((a: Record<string, unknown>) => ({ ...(a as unknown as Alert), sender_name: (a.sender as { full_name?: string } | null)?.full_name ?? null }));
      },
      async get(id) {
        const { data, error } = await sb.from("alerts").select("*, sender:profiles!alerts_sender_id_fkey(full_name)").eq("id", id).maybeSingle();
        if (error) fail(error);
        if (!data) return null;
        return { ...(data as unknown as Alert), sender_name: (data.sender as { full_name?: string } | null)?.full_name ?? null };
      },
      async markRead(id) {
        const { error } = await sb.from("alerts").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
        if (error) fail(error);
      },
      async markAllRead() {
        const { error } = await sb.from("alerts").update({ read_at: new Date().toISOString() }).eq("user_id", await uid()).is("read_at", null);
        if (error) fail(error);
      },
      async remove(id) {
        const { error } = await sb.from("alerts").delete().eq("id", id);
        if (error) fail(error);
      },
      async createSelf({ kind, severity, title, body, relatedId }) {
        const { error } = await sb.from("alerts").insert({ user_id: await uid(), kind, severity, title, body, related_id: relatedId ?? null });
        if (error) fail(error);
      },
      subscribe(onChange) {
        const ch = sb.channel(`alerts-${Math.random().toString(36).slice(2)}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "alerts" }, () => onChange())
          .subscribe();
        return () => void sb.removeChannel(ch);
      },
    },

    circuit: {
      async list() {
        const { data, error } = await sb.from("circuit_breaker_requests")
          .select("*, requester:profiles!circuit_breaker_requests_requester_id_fkey(full_name), approver:profiles!circuit_breaker_requests_approver_id_fkey(full_name)")
          .order("created_at", { ascending: false }).limit(100);
        if (error) fail(error);
        return (data ?? []).map(mapRequest);
      },
      async get(id) {
        const { data, error } = await sb.from("circuit_breaker_requests")
          .select("*, requester:profiles!circuit_breaker_requests_requester_id_fkey(full_name), approver:profiles!circuit_breaker_requests_approver_id_fkey(full_name)")
          .eq("id", id).maybeSingle();
        if (error) fail(error);
        if (!data) return null;
        const { data: hist, error: hErr } = await sb.from("approval_history").select("id,action,note,created_at,actor:profiles(full_name)")
          .eq("request_id", id).order("created_at");
        if (hErr) fail(hErr);
        const history: ApprovalEvent[] = (hist ?? []).map((h: Record<string, unknown>) => ({
          id: h.id as string, action: h.action as ApprovalEvent["action"], note: (h.note as string) ?? null, created_at: h.created_at as string,
          actor_name: ((Array.isArray(h.actor) ? h.actor[0] : h.actor) as { full_name?: string } | null)?.full_name || "Family member",
        }));
        return { request: mapRequest(data), history };
      },
      async create(input) {
        const { data, error } = await sb.rpc("create_circuit_breaker_request", {
          p_approver: input.approver_id, p_amount: input.amount, p_payee: input.payee_label, p_reason: input.reason, p_flags: input.pressure_flags,
        });
        if (error) fail(error);
        return data as string;
      },
      async decide(id, decision, note) {
        const { error } = await sb.rpc("decide_circuit_breaker_request", { p_request: id, p_decision: decision, p_note: note || null });
        if (error) fail(error);
      },
      async cancel(id) {
        const { error } = await sb.rpc("cancel_circuit_breaker_request", { p_request: id });
        if (error) fail(error);
      },
      subscribe(onChange) {
        const ch = sb.channel(`cbr-${Math.random().toString(36).slice(2)}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "circuit_breaker_requests" }, () => onChange())
          .subscribe();
        return () => void sb.removeChannel(ch);
      },
    },
  };
}

function mapRequest(r: Record<string, unknown>): CircuitRequest {
  const name = (v: unknown) => ((Array.isArray(v) ? v[0] : v) as { full_name?: string } | null)?.full_name || "Family member";
  return {
    id: r.id as string,
    requester_id: r.requester_id as string,
    approver_id: r.approver_id as string,
    requester_name: name(r.requester),
    approver_name: name(r.approver),
    amount: Number(r.amount),
    payee_label: r.payee_label as string,
    reason: r.reason as string,
    pressure_flags: (r.pressure_flags as string[]) ?? [],
    status: r.status as CircuitRequest["status"],
    decision_note: (r.decision_note as string) ?? null,
    decided_at: (r.decided_at as string) ?? null,
    created_at: r.created_at as string,
  };
}

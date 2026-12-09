import type {
  AnalysisResult, LiveSegmentResult, ScamReport, LinkOutcome, LinkSource, ChatMessage, AssistantReply, EntityReport,
  Alert, AnalysisOutcome, ApprovalEvent, CircuitRequest, FamilyRole, FamilyState, InvitationCode,
  NewCircuitRequest, Preferences, Profile, ScanRecord, SessionUser, TrustedContact,
} from "../types";

export type BackendMode = "supabase" | "demo";

export type MessageSource = "sms" | "whatsapp" | "email" | "job" | "social";
export type MediaKind = "audio" | "video" | "photo" | "screenshot" | "document";
export type AnalysisStage = "uploading" | "analysing" | "saving";

/**
 * The only surface screens use for data. Two implementations:
 *  - supabaseBackend: production (Supabase Auth/DB/Storage/Edge Functions, Gemini server-side)
 *  - demoBackend: on-device, explicitly labelled demonstration. It never fabricates AI output.
 */
export interface Backend {
  mode: BackendMode;
  aiAvailable: boolean;

  auth: {
    getUser(): Promise<SessionUser | null>;
    onChange(cb: (user: SessionUser | null, event?: string) => void): () => void;
    signUp(email: string, password: string, fullName: string): Promise<{ needsConfirmation: boolean }>;
    signIn(email: string, password: string): Promise<void>;
    sendPasswordReset(email: string): Promise<void>;
    updatePassword(password: string): Promise<void>;
    signOut(): Promise<void>;
    deleteAccount(): Promise<void>;
  };

  profile: {
    get(): Promise<Profile>;
    update(patch: Partial<Pick<Profile, "full_name" | "phone" | "preferred_language">>): Promise<Profile>;
  };

  preferences: {
    get(): Promise<Preferences>;
    update(patch: Partial<Preferences>): Promise<Preferences>;
  };

  scans: {
    list(limit?: number): Promise<ScanRecord[]>;
    get(id: string): Promise<ScanRecord | null>;
    remove(id: string): Promise<void>;
    removeAll(): Promise<void>;
    analyzeMessage(text: string, source?: MessageSource): Promise<AnalysisOutcome>;
    analyzeMedia(file: File, kind: MediaKind, onStage: (s: AnalysisStage) => void): Promise<AnalysisOutcome>;
    /** Link / QR / UPI / phone / e-mail check: rules everywhere, plus domain age, community reports and AI online. */
    checkLink(text: string, source: LinkSource): Promise<LinkOutcome>;
  };

  assistant: {
    /** Conversations are not stored. OTPs, PINs, card and Aadhaar numbers are masked on the server. */
    ask(messages: ChatMessage[]): Promise<AssistantReply>;
  };

  language: {
    /** Translate suspicious text into the user's language. OTPs, PINs, card and Aadhaar numbers are masked first. */
    translate(text: string): Promise<{ translation: string; source_language: string; masked: string[] }>;
    /** Speech-to-text for a short recording made in the app; the audio is not stored. */
    transcribe(audio: Blob): Promise<{ text: string; language: string }>;
  };

  entities: {
    /** Report a scam UPI ID or website so other families are warned. */
    report(kind: "upi" | "domain", value: string, category: string, note: string): Promise<void>;
    myReports(): Promise<EntityReport[]>;
    removeReport(id: string): Promise<void>;
  };

  family: {
    get(): Promise<FamilyState | null>;
    create(name: string): Promise<void>;
    invite(input: { email: string; relationship: string; role: Exclude<FamilyRole, "owner">; canApprove: boolean }): Promise<InvitationCode>;
    revokeInvitation(id: string): Promise<void>;
    acceptInvitation(code: string): Promise<void>;
    updateMember(id: string, input: { relationship: string; role: FamilyRole; canApprove: boolean }): Promise<void>;
    removeMember(id: string): Promise<void>;
    deleteGroup(id: string): Promise<void>;
    notify(input: { kind: "family_alert" | "emergency" | "scam_warning"; severity: Alert["severity"]; title: string; body: string; relatedId?: string }): Promise<number>;
  };

  contacts: {
    list(): Promise<TrustedContact[]>;
    add(c: Omit<TrustedContact, "id">): Promise<void>;
    update(id: string, c: Omit<TrustedContact, "id">): Promise<void>;
    remove(id: string): Promise<void>;
  };

  alerts: {
    list(): Promise<Alert[]>;
    get(id: string): Promise<Alert | null>;
    markRead(id: string): Promise<void>;
    markAllRead(): Promise<void>;
    remove(id: string): Promise<void>;
    createSelf(input: Pick<Alert, "kind" | "severity" | "title" | "body"> & { relatedId?: string }): Promise<void>;
    subscribe(onChange: () => void): () => void;
  };

  calls: {
    /** Report a scam number (E.164). Others only ever receive its hash. */
    report(numberE164: string, category: string, note: string): Promise<void>;
    myReports(): Promise<ScamReport[]>;
    removeReport(id: string): Promise<void>;
    /** Hashes to match incoming calls against on the phone. */
    numberList(): Promise<{ number_hash: string; reports: number; family_reported: boolean; category: string }[]>;
  };

  live: {
    /** Analyse one segment of a shared meeting. The segment is not stored. */
    analyzeSegment(segment: Blob, ctx: { seq: number; notes: string; score: number; priorEvidence: boolean }): Promise<LiveSegmentResult>;
    saveMeeting(input: { title: string; result: AnalysisResult }): Promise<ScanRecord | null>;
  };

  push: {
    register(token: string): Promise<void>;
    unregister(token: string): Promise<void>;
  };

  circuit: {
    list(): Promise<CircuitRequest[]>;
    get(id: string): Promise<{ request: CircuitRequest; history: ApprovalEvent[] } | null>;
    create(input: NewCircuitRequest): Promise<string>;
    decide(id: string, decision: "approved" | "rejected", note: string): Promise<void>;
    cancel(id: string): Promise<void>;
    subscribe(onChange: () => void): () => void;
  };
}

/** localStorage key holding this phone's push token, so sign-out can stop pushes for the old account. */
export const PUSH_TOKEN_KEY = "fs.push.token";

export class BackendError extends Error {
  code: string;
  constructor(message: string, code = "error") {
    super(message);
    this.code = code;
  }
}

export type { AnalysisResult, Indicator, RiskLevel, Confidence, Severity, ScanKind } from "../../supabase/functions/_shared/normalize";
import type { AnalysisResult, RiskLevel, ScanKind } from "../../supabase/functions/_shared/normalize";
import type { LangCode } from "../../supabase/functions/_shared/languages";

export interface SessionUser {
  id: string;
  email: string;
}

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_language: LangCode;
  created_at: string;
}

export interface Preferences {
  notify_scam_alerts: boolean;
  notify_family_alerts: boolean;
  notify_circuit_breaker: boolean;
  share_high_risk_with_family: boolean;
  store_scan_excerpts: boolean;
  retain_media: boolean;
  large_text: boolean;
  media_consent_at: string | null;
}

export interface ScanRecord {
  id: string;
  scan_type: ScanKind;
  input_excerpt: string | null;
  file_name: string | null;
  risk_level: RiskLevel;
  risk_score: number;
  result: AnalysisResult;
  model: string;
  created_at: string;
}

export interface ScamReport {
  id: string;
  number_e164: string;
  category: string;
  note: string;
  created_at: string;
}

export interface LiveSegmentResult {
  result: AnalysisResult & { running_summary?: string };
  seq: number;
}

export interface AnalysisOutcome {
  scan: ScanRecord | null;
  result: AnalysisResult;
  saved: boolean;
}

export type { LinkCheck, Finding, CheckKind } from "../../supabase/functions/_shared/linkRules";
import type { LinkCheck } from "../../supabase/functions/_shared/linkRules";

export type LinkSource = "paste" | "qr" | "sms" | "whatsapp" | "email" | "call";

export interface LinkOutcome extends AnalysisOutcome {
  check: LinkCheck;
  aiUsed: boolean;
  /** Why the AI explanation was not used, if it was not. */
  aiNote: string | null;
}

export type AssistantTool = "scamguard" | "photo" | "qr" | "deepfake" | "callshield" | "meetingshield" | "apps" | "sos" | "learn" | "report" | "family";
export interface ChatMessage { role: "user" | "assistant"; text: string; tools?: AssistantTool[] }
export interface AssistantReply { reply: string; suggested_tools: AssistantTool[]; masked: string[] }

export interface EntityReport {
  id: string;
  kind: "upi" | "domain";
  value: string;
  category: string;
  note: string;
  created_at: string;
}

export type FamilyRole = "owner" | "guardian" | "member";

export interface FamilyGroup {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  group_id: string;
  user_id: string;
  role: FamilyRole;
  relationship: string;
  can_approve_requests: boolean;
  full_name: string;
  phone: string | null;
  created_at: string;
}

export interface FamilyInvitation {
  id: string;
  invitee_email: string;
  relationship: string;
  role: Exclude<FamilyRole, "owner">;
  can_approve_requests: boolean;
  status: "pending" | "accepted" | "revoked";
  expires_at: string;
  created_at: string;
}

export interface FamilyState {
  group: FamilyGroup;
  members: FamilyMember[];
  invitations: FamilyInvitation[];
  isOwner: boolean;
}

export interface InvitationCode {
  invitation_id: string;
  code: string;
  expires_at: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  is_emergency_contact: boolean;
}

export type AlertKind = "scam_warning" | "family_alert" | "emergency" | "circuit_breaker" | "system" | "payment" | "meeting" | "checkin";
export type AlertSeverity = "info" | "low" | "medium" | "high";

export interface Alert {
  id: string;
  kind: AlertKind;
  severity: AlertSeverity;
  title: string;
  body: string;
  related_id: string | null;
  sender_id: string | null;
  sender_name?: string | null;
  read_at: string | null;
  created_at: string;
}

export type RequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface CircuitRequest {
  id: string;
  requester_id: string;
  approver_id: string;
  requester_name: string;
  approver_name: string;
  amount: number;
  payee_label: string;
  reason: string;
  pressure_flags: string[];
  status: RequestStatus;
  decision_note: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface ApprovalEvent {
  id: string;
  action: "created" | "approved" | "rejected" | "cancelled";
  actor_name: string;
  note: string | null;
  created_at: string;
}

export interface NewCircuitRequest {
  approver_id: string;
  amount: number;
  payee_label: string;
  reason: string;
  pressure_flags: string[];
}

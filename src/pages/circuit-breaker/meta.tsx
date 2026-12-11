import { CheckCircle2, CircleSlash, Hourglass, XCircle } from "lucide-react";
import type { RequestStatus } from "../../types";
import { Badge } from "../../components/ui/Badge";

export const STATUS_META: Record<RequestStatus, { label: string; tone: "warning" | "success" | "error" | "neutral"; Icon: typeof Hourglass }> = {
  pending: { label: "Pending", tone: "warning", Icon: Hourglass },
  approved: { label: "Approved", tone: "success", Icon: CheckCircle2 },
  rejected: { label: "Rejected", tone: "error", Icon: XCircle },
  cancelled: { label: "Cancelled", tone: "neutral", Icon: CircleSlash },
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const m = STATUS_META[status];
  return <Badge tone={m.tone} icon={<m.Icon className="size-3.5" />}>{m.label}</Badge>;
}

export const PRESSURE_FLAGS: { id: string; label: string }[] = [
  { id: "authority", label: "Caller says they are police, CBI, ED, customs, RBI or a court" },
  { id: "secrecy", label: "I was told not to tell my family" },
  { id: "urgency", label: "I must pay within minutes or hours" },
  { id: "video_call", label: "I'm being kept on a video or voice call" },
  { id: "refund", label: "They promise the money will be refunded after ‘verification’" },
  { id: "remote_app", label: "They asked me to install an app or share my screen" },
];

export const PAYMENT_APPROVAL_NOTE = "FamilyShield does not connect to, make or block real payments. A family approver must review this request before you continue.";

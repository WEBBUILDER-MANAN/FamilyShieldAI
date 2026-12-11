import { Bell, HandCoins, Info, Siren, ShieldAlert, Users } from "lucide-react";
import type { Alert } from "../../types";
import { IconTile } from "../../components/ui/ListRow";

export const KIND_LABEL: Record<Alert["kind"], string> = {
  scam_warning: "Scam warning", family_alert: "Family", emergency: "Emergency", circuit_breaker: "Payment (old)", payment: "Payment", meeting: "Meeting", checkin: "Check-in", system: "FamilyShield",
};

export function AlertIcon({ alert }: { alert: Pick<Alert, "kind" | "severity"> }) {
  const tone = alert.kind === "emergency" || alert.severity === "high" ? "error" : alert.severity === "medium" ? "warning" : alert.kind === "family_alert" ? "teal" : "primary";
  const I = { scam_warning: ShieldAlert, family_alert: Users, emergency: Siren, circuit_breaker: HandCoins, payment: HandCoins, meeting: Users, checkin: Users, system: Info }[alert.kind] ?? Bell;
  return <IconTile tone={tone}><I className="size-5" strokeWidth={1.75} /></IconTile>;
}

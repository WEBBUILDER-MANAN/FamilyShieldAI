import { useState } from "react";
import { Bell, BellRing, HandCoins, ShieldAlert, Users } from "lucide-react";
import { backend } from "../../services";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { ListGroup } from "../../components/ui/ListRow";
import { Toggle } from "../../components/ui/Toggle";
import { InlineNotice } from "../../components/ui/States";
import { disablePush, enableBrowserNotifications, enablePush, showBrowserTestNotification, usePush, type PushState } from "../../lib/push";
import type { Preferences } from "../../types";

function permissionNote(push: PushState) {
  if (push.unavailable === "web") {
    return typeof Notification === "undefined"
      ? "This browser does not support notification permissions."
      : push.permission === "granted"
        ? "Browser permission is allowed. Background delivery is available only when your deployment has web push configured."
        : push.permission === "denied"
          ? "Blocked in browser settings. Allow notifications for this site, then return here."
          : "Browser notifications are currently not allowed.";
  }
  if (push.error) return push.error;
  if (push.permission === "denied") return "Blocked in Android settings. Open Settings → Apps → FamilyShield AI → Notifications.";
  if (push.unavailable === "not_configured") return "This build was made without Firebase notification support.";
  return push.enabled ? "Allowed for this device." : "Family emergencies and approvals can reach you while the app is closed.";
}

export default function NotificationSettings() {
  const { prefs, setPrefs } = useAuth();
  const toast = useToast();
  const push = usePush();
  const [saving, setSaving] = useState<keyof Preferences | null>(null);

  const setPref = async <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    if (!prefs) return;
    const previous = prefs;
    setPrefs({ ...prefs, [key]: value });
    setSaving(key);
    try {
      setPrefs(await backend.preferences.update({ [key]: value }));
    } catch (error) {
      setPrefs(previous);
      toast(error instanceof Error ? error.message : "Could not save setting", "error");
    } finally {
      setSaving(null);
    }
  };

  const categoryToggle = (key: keyof Preferences) => ({
    checked: Boolean(prefs?.[key]),
    disabled: !prefs || saving === key,
    onChange: (value: boolean) => void setPref(key, value as never),
  });

  const enable = async () => {
    const ok = push.unavailable === "web" ? await enableBrowserNotifications() : await enablePush();
    if (ok) toast("Notifications enabled");
  };

  return (
    <Page>
      <PageHeader title="Notification settings" subtitle="Control permission and alert categories" back="/settings" />

      <Card className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-primary-soft text-primary"><BellRing className="size-6" /></span>
          <div className="flex-1">
            <p className="text-title-lg">Device permission</p>
            <p className="mt-1 text-body text-on-surface-variant">{permissionNote(push)}</p>
          </div>
        </div>
        {push.unavailable !== "not_configured" && (
          <div className="flex gap-3">
            {push.permission !== "granted" ? (
              <Button full size="lg" icon={<Bell className="size-5" />} loading={push.busy} onClick={() => void enable()}>Allow notifications</Button>
            ) : (
              <>
                <Button full variant="tonal" onClick={() => void enable()}>Permission allowed</Button>
                {push.unavailable !== "web" && <Button full variant="secondary" loading={push.busy} onClick={() => void disablePush().then(() => toast("Notifications disabled"))}>Turn off</Button>}
              </>
            )}
          </div>
        )}
        {push.permission === "granted" && push.unavailable === "web" && (
          <Button variant="tonal" full onClick={() => {
            showBrowserTestNotification();
            toast("Test notification sent");
          }}>Send a test notification</Button>
        )}
      </Card>

      {push.permission === "denied" && (
        <div className="mt-4"><InlineNotice tone="warning">Notifications are blocked at device level. FamilyShield cannot request them again until you change the browser or Android app permission.</InlineNotice></div>
      )}

      <h2 className="mb-2 mt-7 px-1 text-label uppercase tracking-wider text-on-surface-variant">Categories</h2>
      <ListGroup className="px-4">
        <Toggle icon={<ShieldAlert className="size-5" />} label="Scam warnings" description="High-risk scan and Meeting Shield findings." {...categoryToggle("notify_scam_alerts")} />
        <Toggle icon={<Users className="size-5" />} label="Family alerts" description="Warnings and updates shared by family members." {...categoryToggle("notify_family_alerts")} />
        <Toggle icon={<HandCoins className="size-5" />} label="Payment approval decisions" description="When requests are approved or rejected. Approval requests needing your decision always come through." {...categoryToggle("notify_circuit_breaker")} />
      </ListGroup>
    </Page>
  );
}

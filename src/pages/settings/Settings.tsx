import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell, Database, FileClock, HandCoins, Info, KeyRound, LogOut, Pencil, Share2, ShieldAlert, ShieldCheck,
  Text, Trash2, Users, Video, UserX, History, BellRing, Languages,
} from "lucide-react";
import { backend } from "../../services";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { fullDate } from "../../lib/format";
import type { Preferences } from "../../types";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Field";
import { ListGroup, ListRow, IconTile } from "../../components/ui/ListRow";
import { Sheet } from "../../components/ui/Sheet";
import { Toggle } from "../../components/ui/Toggle";
import { InlineNotice } from "../../components/ui/States";
import { passwordProblem } from "../auth/AuthLayout";
import { disablePush, enablePush, usePush, type PushState } from "../../lib/push";
import { LanguageSheet } from "../../components/LanguageSheet";
import { LANGUAGES, REVIEWED, t as tr, useLanguage } from "../../i18n";

function pushNote(p: PushState): string {
  if (p.unavailable === "web") return "Available in the FamilyShield Android app.";
  if (p.unavailable === "demo") return "Not available in demo mode.";
  if (p.unavailable === "not_configured") return "This build of the app was made without notification support.";
  if (p.error) return p.error;
  if (p.permission === "denied") return "Blocked in Android settings. Open Settings → Apps → FamilyShield AI → Notifications to allow them.";
  return p.enabled ? "On for this phone. Content is hidden on the lock screen." : "Family emergencies and approvals reach you even when FamilyShield is closed.";
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2 px-1 text-label uppercase tracking-wider text-on-surface-variant">{title}</h2>
      {children}
    </section>
  );
}

function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, setProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [busy, setBusy] = useState(false);
  const phoneErr = phone.trim() && !/^[0-9+ ()-]{6,20}$/.test(phone.trim()) ? "Enter a valid phone number." : null;
  return (
    <Sheet open={open} onClose={onClose} title="Edit profile">
      <form className="flex flex-col gap-4 pb-2" onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim() || phoneErr) return;
        setBusy(true);
        try {
          setProfile(await backend.profile.update({ full_name: name.trim(), phone: phone.trim() || null }));
          toast("Profile updated");
          onClose();
        } catch (err) {
          toast(err instanceof Error ? err.message : "Failed", "error");
        } finally {
          setBusy(false);
        }
      }}>
        <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} error={!name.trim() ? "Name is required." : null} />
        <Input label="Phone (optional)" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={phoneErr}
          hint="Visible only to members of your family so they can call you." />
        <Button type="submit" full size="lg" loading={busy}>Save</Button>
      </form>
    </Sheet>
  );
}

function PasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const err = passwordProblem(pw);
  return (
    <Sheet open={open} onClose={onClose} title="Change password">
      <form className="flex flex-col gap-4 pb-2" onSubmit={async (e) => {
        e.preventDefault();
        setTouched(true);
        if (err) return;
        setBusy(true);
        try {
          await backend.auth.updatePassword(pw);
          toast("Password changed");
          setPw("");
          onClose();
        } catch (e2) {
          toast(e2 instanceof Error ? e2.message : "Failed", "error");
        } finally {
          setBusy(false);
        }
      }}>
        <Input label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={touched ? err : null} hint="At least 8 characters with a letter and a number." />
        <Button type="submit" full size="lg" loading={busy}>Update password</Button>
      </form>
    </Sheet>
  );
}

function DeleteAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title="Delete account">
      <div className="flex flex-col gap-4 pb-2">
        <InlineNotice tone="error" icon={<ShieldAlert className="size-4" />}>
          This permanently deletes your profile, scan history, alerts, trusted contacts and any family you own. Family members you belong to will no longer see you. This can't be undone.
        </InlineNotice>
        <Input label="Type DELETE to confirm" value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" />
        <Button variant="danger" full size="lg" disabled={text !== "DELETE"} loading={busy} icon={<UserX className="size-5" />} onClick={async () => {
          setBusy(true);
          try {
            await backend.auth.deleteAccount();
            toast("Your account was deleted");
            navigate("/welcome", { replace: true });
          } catch (e) {
            toast(e instanceof Error ? e.message : "Failed", "error");
            setBusy(false);
          }
        }}>Delete my account</Button>
      </div>
    </Sheet>
  );
}

export default function Settings() {
  const { user, profile, prefs, setPrefs } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<"profile" | "password" | "delete" | null>(null);
  const [saving, setSaving] = useState<keyof Preferences | null>(null);

  const setPref = async <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    if (!prefs) return;
    const prev = prefs;
    setPrefs({ ...prefs, [key]: value });
    setSaving(key);
    try {
      setPrefs(await backend.preferences.update({ [key]: value }));
    } catch (e) {
      setPrefs(prev);
      toast(e instanceof Error ? e.message : "Could not save setting", "error");
    } finally {
      setSaving(null);
    }
  };
  const push = usePush();
  const lang = useLanguage();
  const [langOpen, setLangOpen] = useState(false);
  const t = (key: keyof Preferences) => ({ checked: Boolean(prefs?.[key]), disabled: !prefs || saving === key, onChange: (v: boolean) => void setPref(key, v as never) });

  return (
    <Page>
      <PageHeader title="Profile & settings" back />
      <Card className="flex items-center gap-4">
        <Avatar name={profile?.full_name || "?"} size={60} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-title-lg">{profile?.full_name || "Your name"}</p>
          <p className="truncate text-body text-on-surface-variant">{user?.email}</p>
          {profile?.phone && <p className="font-mono text-[13px] text-on-surface-variant">{profile.phone}</p>}
        </div>
        <Button size="sm" variant="tonal" icon={<Pencil className="size-4" />} onClick={() => setSheet("profile")}>Edit</Button>
      </Card>

      <Group title={tr("lang.title")}>
        <ListGroup>
          <ListRow onClick={() => setLangOpen(true)} leading={<IconTile><Languages className="size-5" /></IconTile>}
            title={<span lang={lang}>{LANGUAGES[lang].native}{lang !== "en" && <span className="text-on-surface-variant"> · {LANGUAGES[lang].english}</span>}</span>}
            subtitle={REVIEWED.includes(lang) ? tr("lang.subtitle") : `${tr("lang.beta")} · ${tr("lang.aiNote")}`} />
        </ListGroup>
      </Group>

      <Group title="Family">
        <ListGroup>
          <ListRow to="/family" leading={<IconTile tone="teal"><Users className="size-5" /></IconTile>} title="Family Network" subtitle="Members, invitations and trusted contacts" />
          <ListRow to="/circuit" leading={<IconTile tone="warning"><HandCoins className="size-5" /></IconTile>} title="Circuit Breaker" subtitle="Approval requests and decisions" />
          <div className="px-4"><Toggle icon={<Share2 className="size-5" />} label="Let me alert family about scams" description="Shows “Alert my family” on high-risk results." {...t("share_high_risk_with_family")} /></div>
        </ListGroup>
      </Group>

      <Group title="Notifications">
        <ListGroup className="px-4">
          <Toggle icon={<BellRing className="size-5" />} label="Notifications when app is closed" description={pushNote(push)}
            checked={push.enabled} disabled={Boolean(push.unavailable) || push.busy}
            onChange={(v) => void (v ? enablePush() : disablePush())} />
          <Toggle icon={<ShieldAlert className="size-5" />} label="Scam warnings" description="Log high-risk scan results in Alert Centre." {...t("notify_scam_alerts")} />
          <Toggle icon={<Bell className="size-5" />} label="Family alerts" description="Updates when family members share warnings. Emergency alerts always come through." {...t("notify_family_alerts")} />
          <Toggle icon={<HandCoins className="size-5" />} label="Approval decisions" description="When your Circuit Breaker requests are approved or rejected. Requests needing your approval always come through." {...t("notify_circuit_breaker")} />
        </ListGroup>
        <p className="mt-2 px-1 text-label text-on-surface-variant">The switches below choose which alerts you get, both in the app and as notifications.</p>
      </Group>

      <Group title="Privacy & data">
        <ListGroup>
          <div className="px-4">
            <Toggle icon={<FileClock className="size-5" />} label="Save message excerpts" description="Keep the first 600 characters of checked messages in your history." {...t("store_scan_excerpts")} />
            <Toggle icon={<Video className="size-5" />} label="Keep uploaded media" description="Off: audio & video are deleted right after analysis (recommended)." {...t("retain_media")} />
          </div>
          <ListRow leading={<IconTile tone="neutral"><ShieldCheck className="size-5" /></IconTile>} title="Media analysis consent"
            subtitle={prefs?.media_consent_at ? `Given ${fullDate(prefs.media_consent_at)}` : "Not given — you'll be asked before your first upload"}
            trailing={prefs?.media_consent_at ? <Button size="sm" variant="ghost" onClick={() => void setPref("media_consent_at", null)}>Withdraw</Button> : undefined} chevron={false} />
          <ListRow to="/history" leading={<IconTile><History className="size-5" /></IconTile>} title="History & reports" subtitle="Review or export your scans" />
          <ListRow onClick={async () => {
            if (!confirm("Delete ALL your scan history? This can't be undone.")) return;
            try { await backend.scans.removeAll(); toast("Scan history deleted"); } catch (e) { toast(e instanceof Error ? e.message : "Failed", "error"); }
          }} leading={<IconTile tone="error"><Trash2 className="size-5" /></IconTile>} title={<span className="text-error">Delete all scan history</span>} chevron={false} />
        </ListGroup>
        <div className="mt-3"><InlineNotice tone="info" icon={<Database className="size-4" />}>
          We never ask for bank logins, OTPs or UPI PINs, never record calls, and never read other apps. Messages and media you submit are analysed by Google Gemini through our secure server.
        </InlineNotice></div>
      </Group>

      <Group title="Accessibility">
        <ListGroup className="px-4">
          <Toggle icon={<Text className="size-5" />} label="Larger text" description="Easier reading for everyone." {...t("large_text")} />
        </ListGroup>
      </Group>

      <Group title="Account">
        <ListGroup>
          <ListRow onClick={() => setSheet("password")} leading={<IconTile><KeyRound className="size-5" /></IconTile>} title="Change password" />
          <ListRow onClick={async () => { await backend.auth.signOut(); navigate("/auth/login", { replace: true }); }}
            leading={<IconTile tone="neutral"><LogOut className="size-5" /></IconTile>} title="Log out" chevron={false} />
          <ListRow onClick={() => setSheet("delete")} leading={<IconTile tone="error"><UserX className="size-5" /></IconTile>} title={<span className="text-error">Delete account</span>} />
        </ListGroup>
      </Group>

      <div className="mt-8 flex flex-col items-center gap-2 text-center">
        <Badge tone={backend.mode === "demo" ? "warning" : "teal"} icon={<Info className="size-3.5" />}>
          {backend.mode === "demo" ? "Demo mode · on-device data" : "Connected to FamilyShield cloud"}
        </Badge>
        <p className="text-label text-outline">FamilyShield AI v1.0.0 · INNOTECH 2026 prototype</p>
        <p className="max-w-xs text-label-sm text-outline">AI-assisted guidance, not a guarantee. FamilyShield does not connect to banks or block real payments.</p>
      </div>

      <ProfileSheet key={`p-${sheet}`} open={sheet === "profile"} onClose={() => setSheet(null)} />
      <PasswordSheet open={sheet === "password"} onClose={() => setSheet(null)} />
      <DeleteAccountSheet open={sheet === "delete"} onClose={() => setSheet(null)} />
      <LanguageSheet open={langOpen} onClose={() => setLangOpen(false)} />
    </Page>
  );
}

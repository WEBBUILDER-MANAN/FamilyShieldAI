import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, KeyRound, LogOut, Mail, MessageSquare, Pencil, Phone, Plus, Share2, ShieldCheck, Siren, Trash2, UserPlus, Users, Clock3 } from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { relativeTime } from "../../lib/format";
import type { FamilyMember, FamilyState, InvitationCode, TrustedContact } from "../../types";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, SectionHeader } from "../../components/ui/Card";
import { Input, Select } from "../../components/ui/Field";
import { ListGroup, ListRow, IconTile } from "../../components/ui/ListRow";
import { Sheet } from "../../components/ui/Sheet";
import { Segmented, Toggle } from "../../components/ui/Toggle";
import { EmptyState, ErrorState, InlineNotice, ListSkeleton } from "../../components/ui/States";
import { EMAIL_RE } from "../auth/AuthLayout";

const RELATIONSHIPS = ["Mother", "Father", "Son", "Daughter", "Spouse", "Brother", "Sister", "Grandparent", "Grandchild", "Relative", "Friend"];
const PHONE_RE = /^[0-9+ ()-]{6,20}$/;

function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>, success?: string) => {
    setBusy(true);
    try {
      await fn();
      if (success) toast(success);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Something went wrong", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/* ───────── No family yet ───────── */
function NoFamily({ onDone }: { onDone: () => void }) {
  const { profile } = useAuth();
  const [mode, setMode] = useState<"create" | "join">("create");
  const surname = profile?.full_name?.trim().split(/\s+/).slice(-1)[0];
  const [name, setName] = useState(surname ? `${surname} Family` : "");
  const [code, setCode] = useState("");
  const { busy, run } = useAction();

  return (
    <div className="flex flex-col gap-4">
      <EmptyState icon={<Users className="size-7" />} title="Bring your family together"
        body="Create a family circle and invite the people you trust most, or join one you've been invited to." />
      <Segmented label="Create or join" value={mode} onChange={setMode} options={[{ value: "create", label: "Create family" }, { value: "join", label: "Join with code" }]} />
      <Card>
        {mode === "create" ? (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void run(() => backend.family.create(name.trim()), "Family created").then((ok) => ok && onDone()); }}>
            <Input label="Family name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Sharma Family" />
            <Button type="submit" full size="lg" loading={busy} disabled={!name.trim()}>Create family</Button>
          </form>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void run(() => backend.family.acceptInvitation(code), "Welcome to your family!").then((ok) => ok && onDone()); }}>
            <Input label="Invitation code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 9))}
              icon={<KeyRound className="size-5" />} placeholder="ABCD-2345" className="font-mono tracking-[0.2em]" autoCapitalize="characters"
              hint="Ask the family owner for your code. It only works for the email address they invited." />
            <Button type="submit" full size="lg" loading={busy} disabled={code.replace("-", "").length < 8}>Join family</Button>
          </form>
        )}
      </Card>
    </div>
  );
}

/* ───────── Invite ───────── */
function InviteSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState("Daughter");
  const [role, setRole] = useState<"guardian" | "member">("guardian");
  const [canApprove, setCanApprove] = useState(true);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<InvitationCode | null>(null);
  const { busy, run } = useAction();
  const pretty = result ? `${result.code.slice(0, 4)}-${result.code.slice(4)}` : "";
  const message = `Join our family on FamilyShield AI. Sign up with ${email} and enter code ${pretty} under Family → Join with code. The code expires in 7 days.`;

  const close = () => {
    setResult(null);
    setEmail("");
    setTouched(false);
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title={result ? "Invitation ready" : "Invite family member"}>
      {result ? (
        <div className="flex flex-col items-center gap-4 pb-2 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-secondary-soft text-secondary"><ShieldCheck className="size-8" /></span>
          <p className="text-body-lg text-on-surface-variant">Share this one-time code with <strong className="text-on-surface">{email}</strong>. It works only when they sign in with that email.</p>
          <div className="w-full rounded-lg bg-primary-soft py-5 font-mono text-[32px] font-semibold tracking-[0.25em] text-primary">{pretty}</div>
          <p className="text-label text-on-surface-variant">Shown once · expires {new Date(result.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
          <div className="flex w-full gap-3">
            <Button variant="secondary" full icon={<Copy className="size-4" />} onClick={async () => {
              try { await navigator.clipboard.writeText(message); toast("Invitation copied"); } catch { toast("Copy not available", "error"); }
            }}>Copy</Button>
            <Button full icon={<Share2 className="size-4" />} onClick={async () => {
              if (navigator.share) await navigator.share({ title: "FamilyShield invitation", text: message }).catch(() => undefined);
              else window.location.href = `sms:?body=${encodeURIComponent(message)}`;
            }}>Share</Button>
          </div>
          <Button variant="ghost" full onClick={close}>Done</Button>
        </div>
      ) : (
        <form className="flex flex-col gap-4 pb-2" onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!EMAIL_RE.test(email.trim())) return;
          void run(async () => {
            const r = await backend.family.invite({ email: email.trim(), relationship, role, canApprove });
            setResult(r);
            onCreated();
          });
        }}>
          <Input label="Their email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} icon={<Mail className="size-5" />}
            error={touched && !EMAIL_RE.test(email.trim()) ? "Enter a valid email address." : null} />
          <Select label="Relationship to you" value={relationship} onChange={(e) => setRelationship(e.target.value)}>
            {RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}
          </Select>
          <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as "guardian" | "member")}
            hint={role === "guardian" ? "Guardians look out for others in the family." : "Members are protected and receive family alerts."}>
            <option value="guardian">Guardian</option>
            <option value="member">Member</option>
          </Select>
          <Toggle label="Can approve payments" description="They can approve or stop Circuit Breaker requests." checked={canApprove} onChange={setCanApprove} />
          <Button type="submit" full size="lg" loading={busy} icon={<UserPlus className="size-5" />}>Create invitation</Button>
        </form>
      )}
    </Sheet>
  );
}

/* ───────── Edit member ───────── */
function MemberSheet({ member, family, onClose, onChanged }: { member: FamilyMember | null; family: FamilyState; onClose: () => void; onChanged: () => void }) {
  const { user } = useAuth();
  const [relationship, setRelationship] = useState(member?.relationship ?? "");
  const [role, setRole] = useState(member?.role ?? "member");
  const [canApprove, setCanApprove] = useState(member?.can_approve_requests ?? false);
  const { busy, run } = useAction();
  if (!member) return null;
  const isSelf = member.user_id === user?.id;
  const editable = family.isOwner;

  return (
    <Sheet open onClose={onClose} title={member.full_name}>
      <div className="flex flex-col gap-4 pb-2">
        <div className="flex items-center gap-3">
          <Avatar name={member.full_name} size={56} />
          <div>
            <p className="text-title-lg">{member.full_name}{isSelf && " (you)"}</p>
            <p className="text-body capitalize text-on-surface-variant">{member.role} · joined {relativeTime(member.created_at)}</p>
          </div>
        </div>
        {member.phone && !isSelf && (
          <div className="flex gap-3">
            <a href={`tel:${member.phone}`} className="flex-1"><Button variant="tonal" full icon={<Phone className="size-4" />}>Call</Button></a>
            <a href={`sms:${member.phone}`} className="flex-1"><Button variant="tonal" full icon={<MessageSquare className="size-4" />}>Message</Button></a>
          </div>
        )}
        {editable ? (
          <>
            <Input label="Relationship" value={relationship} onChange={(e) => setRelationship(e.target.value)} maxLength={40} />
            {member.role !== "owner" && (
              <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as FamilyMember["role"])}>
                <option value="guardian">Guardian</option>
                <option value="member">Member</option>
              </Select>
            )}
            <Toggle label="Can approve payments" description="Receives and decides Circuit Breaker requests." checked={canApprove} onChange={setCanApprove} />
            <Button full loading={busy} onClick={() => void run(() => backend.family.updateMember(member.id, { relationship, role, canApprove }), "Member updated").then((ok) => ok && (onChanged(), onClose()))}>Save changes</Button>
            {member.role !== "owner" && (
              <Button variant="ghost" full className="text-error" icon={<Trash2 className="size-4" />}
                onClick={() => confirm(`Remove ${member.full_name} from the family?`) && void run(() => backend.family.removeMember(member.id), "Member removed").then((ok) => ok && (onChanged(), onClose()))}>
                Remove from family
              </Button>
            )}
          </>
        ) : (
          <div className="flex flex-wrap gap-2">
            {member.relationship && <Badge tone="teal">{member.relationship}</Badge>}
            {member.can_approve_requests && <Badge tone="primary">Can approve payments</Badge>}
          </div>
        )}
        {isSelf && !family.isOwner && (
          <Button variant="ghost" full className="text-error" icon={<LogOut className="size-4" />}
            onClick={() => confirm("Leave this family? You'll stop receiving family alerts.") && void run(() => backend.family.removeMember(member.id), "You left the family").then((ok) => ok && (onChanged(), onClose()))}>
            Leave family
          </Button>
        )}
      </div>
    </Sheet>
  );
}

/* ───────── Emergency ───────── */
const TEMPLATES = [
  "I'm getting a suspicious call from someone claiming to be police/CBI. Please call me now.",
  "Someone is pressuring me to send money urgently. Please check on me.",
  "I think I may have been scammed. I need help.",
];

function EmergencySheet({ open, onClose, contacts, hasFamily }: { open: boolean; onClose: () => void; contacts: TrustedContact[]; hasFamily: boolean }) {
  const [msg, setMsg] = useState(TEMPLATES[0]);
  const { busy, run } = useAction();
  const toast = useToast();
  const emergency = contacts.filter((c) => c.is_emergency_contact);
  return (
    <Sheet open={open} onClose={onClose} title="Emergency alert">
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-body-lg text-on-surface-variant">Your family will get a high-priority alert in their FamilyShield app.</p>
        <div className="flex flex-col gap-2">
          {TEMPLATES.map((t) => (
            <button key={t} onClick={() => setMsg(t)} className={`pressable rounded-md p-3 text-left text-body ring-1 ${msg === t ? "bg-error-container/50 ring-error" : "ring-outline-variant"}`}>{t}</button>
          ))}
        </div>
        <Button variant="danger" size="lg" full loading={busy} disabled={!hasFamily} icon={<Siren className="size-5" />}
          onClick={() => void run(async () => {
            const n = await backend.family.notify({ kind: "emergency", severity: "high", title: "Emergency: please check on me", body: msg });
            toast(n > 0 ? `Emergency alert sent to ${n} family member${n === 1 ? "" : "s"}` : "No other family members to alert yet", n > 0 ? "success" : "info");
            onClose();
          })}>Alert Family</Button>
        {!hasFamily && <p className="text-body text-on-surface-variant">Create a family first to send in-app alerts.</p>}
        {emergency.length > 0 && (
          <>
            <p className="mt-2 text-label-lg text-on-surface-variant">Or contact directly</p>
            <ListGroup>
              {emergency.map((c) => (
                <ListRow key={c.id} leading={<Avatar name={c.name} size={40} />} title={c.name} subtitle={c.relationship || c.phone} chevron={false}
                  trailing={<div className="flex gap-1">
                    <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="flex size-11 items-center justify-center rounded-full bg-success-container text-success"><Phone className="size-5" /></a>
                    <a href={`sms:${c.phone}?body=${encodeURIComponent(msg)}`} aria-label={`Message ${c.name}`} className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary"><MessageSquare className="size-5" /></a>
                  </div>} />
              ))}
            </ListGroup>
          </>
        )}
        <a href="tel:1930" className="text-center text-label-lg text-error">Reported fraud? Call the cyber helpline 1930</a>
      </div>
    </Sheet>
  );
}

/* ───────── Contacts ───────── */
function ContactSheet({ contact, open, onClose, onSaved }: { contact: TrustedContact | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(contact?.name ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [relationship, setRelationship] = useState(contact?.relationship ?? "");
  const [emergency, setEmergency] = useState(contact?.is_emergency_contact ?? true);
  const [touched, setTouched] = useState(false);
  const { busy, run } = useAction();
  const errs = { name: !name.trim() ? "Enter a name." : null, phone: !PHONE_RE.test(phone.trim()) ? "Enter a valid phone number." : null };
  return (
    <Sheet open={open} onClose={onClose} title={contact ? "Edit contact" : "Add trusted contact"}>
      <form className="flex flex-col gap-4 pb-2" onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (errs.name || errs.phone) return;
        const body = { name: name.trim(), phone: phone.trim(), relationship: relationship.trim(), is_emergency_contact: emergency };
        void run(() => (contact ? backend.contacts.update(contact.id, body) : backend.contacts.add(body)), "Contact saved").then((ok) => ok && (onSaved(), onClose()));
      }}>
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} error={touched ? errs.name : null} />
        <Input label="Phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" error={touched ? errs.phone : null} />
        <Input label="Relationship (optional)" value={relationship} onChange={(e) => setRelationship(e.target.value)} maxLength={40} />
        <Toggle label="Emergency contact" description="Shown in the emergency alert sheet." checked={emergency} onChange={setEmergency} />
        <Button type="submit" full size="lg" loading={busy}>Save contact</Button>
        {contact && <Button variant="ghost" full className="text-error" icon={<Trash2 className="size-4" />}
          onClick={() => void run(() => backend.contacts.remove(contact.id), "Contact removed").then((ok) => ok && (onSaved(), onClose()))}>Delete contact</Button>}
      </form>
    </Sheet>
  );
}

function ContactsTab({ contacts, reload }: { contacts: TrustedContact[]; reload: () => void }) {
  const [editing, setEditing] = useState<TrustedContact | null | "new">(null);
  return (
    <>
      <p className="mb-4 text-body-lg text-on-surface-variant">People you can reach quickly in an emergency — even if they don't use FamilyShield. Stored privately; only you can see them.</p>
      {contacts.length === 0 ? (
        <EmptyState icon={<Phone className="size-7" />} title="No trusted contacts" body="Add someone you'd call first if a scammer is pressuring you." />
      ) : (
        <ListGroup>
          {contacts.map((c) => (
            <ListRow key={c.id} leading={<Avatar name={c.name} size={42} />} title={c.name} chevron={false}
              subtitle={<><span className="font-mono text-[13px]">{c.phone}</span>{c.relationship ? ` · ${c.relationship}` : ""}{c.is_emergency_contact && <span className="ml-1.5 text-label text-error">· Emergency</span>}</>}
              trailing={<span className="flex shrink-0 items-center gap-1">
                <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="flex size-10 items-center justify-center rounded-full bg-success-container text-success"><Phone className="size-4" /></a>
                <button onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`} className="pressable flex size-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"><Pencil className="size-4" /></button>
              </span>} />
          ))}
        </ListGroup>
      )}
      <Button variant="secondary" full className="mt-4" icon={<Plus className="size-5" />} onClick={() => setEditing("new")}>Add trusted contact</Button>
      {editing && <ContactSheet key={editing === "new" ? "new" : editing.id} open contact={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}

/* ───────── Page ───────── */
export default function Family() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "contacts" ? "contacts" : "members";
  const fam = useAsync(() => backend.family.get(), []);
  const contacts = useAsync(() => backend.contacts.list(), []);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(() => params.get("sos") === "1");
  const [member, setMember] = useState<FamilyMember | null>(null);
  const { run } = useAction();
  const family = fam.data;

  return (
    <Page>
      <PageHeader title="Family Network" subtitle="The people who look out for each other." actions={
        <Button size="sm" variant="danger" icon={<Siren className="size-4" />} onClick={() => setSosOpen(true)}>SOS</Button>
      } />
      <Segmented label="Family sections" value={tab} onChange={(v) => setParams(v === "contacts" ? { tab: "contacts" } : {}, { replace: true })}
        options={[{ value: "members", label: "Family" }, { value: "contacts", label: "Trusted contacts" }]} />
      <div className="mt-5">
        {tab === "contacts" ? (
          contacts.loading && !contacts.data ? <ListSkeleton /> : contacts.error ? <ErrorState error={contacts.error} onRetry={contacts.reload} /> :
            <ContactsTab contacts={contacts.data ?? []} reload={contacts.reload} />
        ) : fam.loading && !fam.data ? <ListSkeleton rows={4} /> : fam.error ? <ErrorState error={fam.error} onRetry={fam.reload} /> : !family ? (
          <NoFamily onDone={fam.reload} />
        ) : (
          <>
            <Card className="flex items-center gap-4 bg-[linear-gradient(135deg,#E6FAF7,#FFFFFF)]">
              <div className="flex -space-x-3">{family.members.slice(0, 3).map((m) => <Avatar key={m.id} name={m.full_name} size={44} ring />)}</div>
              <div className="flex-1">
                <p className="text-title-lg">{family.group.name}</p>
                <p className="flex items-center gap-1.5 text-body text-secondary"><span className="size-2 rounded-full bg-teal" /> {family.members.length} connected</p>
              </div>
            </Card>

            <SectionHeader title="Members" action={family.isOwner && <Button size="sm" variant="tonal" icon={<UserPlus className="size-4" />} onClick={() => setInviteOpen(true)}>Invite</Button>} />
            <ListGroup>
              {family.members.map((m) => (
                <ListRow key={m.id} onClick={() => setMember(m)} leading={<Avatar name={m.full_name} size={44} />}
                  title={<>{m.full_name}{m.user_id === user?.id && <span className="font-normal text-on-surface-variant"> (you)</span>}</>}
                  subtitle={[m.relationship, m.role === "owner" ? "Owner" : m.role === "guardian" ? "Guardian" : "Member"].filter(Boolean).join(" · ")}
                  trailing={m.can_approve_requests ? <Badge tone="primary" icon={<ShieldCheck className="size-3.5" />}>Approver</Badge> : undefined} />
              ))}
            </ListGroup>

            {family.isOwner && family.invitations.length > 0 && (
              <>
                <SectionHeader title="Pending invitations" />
                <ListGroup>
                  {family.invitations.map((inv) => (
                    <ListRow key={inv.id} leading={<IconTile tone="neutral"><Clock3 className="size-5" /></IconTile>} title={inv.invitee_email} chevron={false}
                      subtitle={`${inv.relationship || "Member"} · expires ${relativeTime(inv.expires_at).replace(" ago", "")}`}
                      trailing={<Button size="sm" variant="ghost" className="text-error" onClick={() => void run(() => backend.family.revokeInvitation(inv.id), "Invitation revoked").then(fam.reload)}>Revoke</Button>} />
                  ))}
                </ListGroup>
              </>
            )}

            {family.isOwner && (
              <div className="mt-4"><InlineNotice tone="info" icon={<ShieldCheck className="size-4" />}>
                <span className="block">Invitations use a one-time code that only works for the invited email. Knowing someone's email alone never grants access.</span>
              </InlineNotice></div>
            )}
            {family.isOwner && (
              <button className="mx-auto mt-6 flex items-center gap-2 text-label-lg text-error" onClick={() => {
                if (confirm("Delete this family for everyone? Pending approvals will be cancelled.")) void run(() => backend.family.deleteGroup(family.group.id), "Family deleted").then(fam.reload);
              }}><Trash2 className="size-4" /> Delete family circle</button>
            )}
          </>
        )}
      </div>
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} onCreated={fam.reload} />
      {member && family && <MemberSheet key={member.id} member={member} family={family} onClose={() => setMember(null)} onChanged={fam.reload} />}
      <EmergencySheet open={sosOpen} onClose={() => setSosOpen(false)} contacts={contacts.data ?? []} hasFamily={Boolean(family)} />
    </Page>
  );
}

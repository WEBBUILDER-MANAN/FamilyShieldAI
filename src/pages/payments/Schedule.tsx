import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Field";

export default function Schedule() {
  const [me, setMe] = useState("");
  const [meetings, setMeetings] = useState<any[]>([]);
  const [checks, setChecks] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const [u, m, c, f] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("meetings").select("*").order("starts_at", { ascending: false }).limit(30),
      supabase.from("safety_checkins").select("*").order("requested_at", { ascending: false }).limit(20),
      supabase.from("family_members").select("user_id, role, profiles(full_name)"),
    ]);
    setError((m.error ?? c.error ?? f.error)?.message ?? "");
    setMe(u.data.user?.id ?? ""); setMeetings(m.data ?? []); setChecks(c.data ?? []); setMembers(f.data ?? []);
  }, []);
  useEffect(() => {
    void load();
    const ch = supabase?.channel("schedule").on("postgres_changes", { event: "*", schema: "public" }, () => void load()).subscribe();
    return () => { if (ch) void supabase?.removeChannel(ch); };
  }, [load]);

  async function call(fn: string, args: object) {
    const res = await supabase!.rpc(fn, args);
    await load();
    if (res.error) setError(res.error.message);
    return !res.error;
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (await call("create_meeting", { p_title: f.get("title"), p_location: f.get("location"),
      p_starts: new Date(String(f.get("at"))).toISOString(), p_reminder: Number(f.get("reminder")) })) form.reset();
  }
  const name = (id: string) => members.find((m) => m.user_id === id)?.profiles?.full_name ?? "Family member";
  const guardian = members.some((m) => m.user_id === me && m.role !== "member");
  const when = (d: string) => new Date(d).toLocaleString("en-IN");

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-32">
      <PageHeader title="Meetings & Check-ins" back />
      {!supabase && <Card className="p-4">This needs a connected Supabase project. It is not available in demo mode.</Card>}
      {error && <p role="alert" className="text-body text-error">{error}</p>}
      {supabase && (
        <Card className="p-4">
          <form onSubmit={create} className="space-y-3">
            <Input label="Meeting title" name="title" required maxLength={100} />
            <Input label="Location or link" name="location" maxLength={300} />
            <Input label="Date and time (your device’s timezone)" name="at" type="datetime-local" required />
            <Select label="Reminder" name="reminder" defaultValue="15">
              <option value="30">30 minutes before</option><option value="15">15 minutes before</option>
              <option value="5">5 minutes before</option><option value="0">At meeting time</option>
            </Select>
            <Button type="submit" full>Schedule for the family</Button>
          </form>
        </Card>
      )}
      {meetings.map((m) => (
        <Card key={m.id} className="space-y-1 p-4">
          <p className="text-title">{m.title}</p>
          <p className="text-body">{when(m.starts_at)} {m.location}</p>
          <p className="text-body">{m.cancelled ? "Cancelled" : new Date(m.starts_at) > new Date() ? "Upcoming" : "Past"}</p>
          {!m.cancelled && m.created_by === me && new Date(m.starts_at) > new Date() &&
            <Button variant="tonal" onClick={() => window.confirm("Cancel this meeting?") && call("cancel_meeting", { p_id: m.id })}>Cancel meeting</Button>}
        </Card>
      ))}
      <h2 className="text-title">Safety check-ins</h2>
      {guardian && members.filter((m) => m.user_id !== me).map((m) =>
        <Button key={m.user_id} variant="tonal" full onClick={() => call("request_checkin", { p_user: m.user_id })}>Ask {name(m.user_id)} to check in</Button>)}
      {checks.map((c) => (
        <Card key={c.id} className="space-y-2 p-4">
          <p className="text-body">{name(c.recipient_id)} · {when(c.requested_at)} · {c.status === "safe" ? "Confirmed safe" : "Awaiting response"}</p>
          {c.status === "pending" && c.recipient_id === me && <Button onClick={() => call("confirm_safe", { p_id: c.id })}>I’m Safe</Button>}
        </Card>
      ))}
    </div>
  );
}

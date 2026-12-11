create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.family_groups(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  location text not null default '' check (char_length(location) <= 300),
  starts_at timestamptz not null,
  reminder_minutes int not null check (reminder_minutes in (0,5,15,30)),
  cancelled boolean not null default false,
  reminded_at timestamptz
);
create table public.safety_checkins (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.family_groups(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','safe')),
  requested_at timestamptz not null default now(),
  responded_at timestamptz
);
alter table public.meetings enable row level security;
alter table public.safety_checkins enable row level security;
create policy m_read on public.meetings for select to authenticated using (is_group_member(group_id));
create policy c_read on public.safety_checkins for select to authenticated
  using (is_group_member(group_id) and auth.uid() in (requested_by, recipient_id));
revoke all on public.meetings, public.safety_checkins from anon, authenticated;
grant select on public.meetings, public.safety_checkins to authenticated;
grant all on public.meetings, public.safety_checkins to service_role;
alter publication supabase_realtime add table public.meetings, public.safety_checkins;

alter table public.alerts drop constraint alerts_kind_check;
alter table public.alerts add constraint alerts_kind_check
  check (kind in ('scam_warning','family_alert','emergency','circuit_breaker','system','payment','meeting','checkin'));

create function public.tell_group(p_group uuid, p_kind text, p_title text, p_body text, p_only uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body)
  select user_id, p_group, auth.uid(), p_kind, 'medium', p_title, p_body from family_members
  where group_id = p_group and user_id is distinct from auth.uid() and (p_only is null or user_id = p_only);
$$;
create function public.create_meeting(p_title text, p_location text, p_starts timestamptz, p_reminder int)
returns void language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select group_id into g from family_members where user_id = auth.uid() limit 1;
  if g is null then raise exception 'Join a family first'; end if;
  if p_starts <= now() then raise exception 'Choose a future time'; end if;
  insert into meetings (group_id, created_by, title, location, starts_at, reminder_minutes)
    values (g, auth.uid(), p_title, p_location, p_starts, p_reminder);
  perform tell_group(g, 'meeting', 'New family meeting', p_title);
end $$;
create function public.cancel_meeting(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare m meetings;
begin
  update meetings set cancelled = true where id = p_id and created_by = auth.uid() and is_group_member(group_id) and not cancelled returning * into m;
  if m.id is null then raise exception 'Not allowed'; end if;
  perform tell_group(m.group_id, 'meeting', 'Meeting cancelled', m.title);
end $$;
create function public.request_checkin(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select a.group_id into g from family_members a join family_members b using (group_id)
    where a.user_id = auth.uid() and a.role in ('owner','guardian') and b.user_id = p_user and p_user <> auth.uid() limit 1;
  if g is null then raise exception 'Only a guardian can request a check-in'; end if;
  if exists (select 1 from safety_checkins where recipient_id = p_user and group_id = g and status = 'pending' and requested_at > now() - interval '5 minutes')
    then raise exception 'Already requested. Awaiting response.'; end if;
  insert into safety_checkins (group_id, requested_by, recipient_id) values (g, auth.uid(), p_user);
  perform tell_group(g, 'checkin', 'Family safety check-in', 'Please confirm you are safe.', p_user);
end $$;
create function public.confirm_safe(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare c safety_checkins;
begin
  update safety_checkins set status = 'safe', responded_at = now()
    where id = p_id and recipient_id = auth.uid() and is_group_member(group_id) and status = 'pending' returning * into c;
  if c.id is null then raise exception 'Not allowed'; end if;
  perform tell_group(c.group_id, 'checkin', 'Check-in completed', 'A family member confirmed they are safe.', c.requested_by);
end $$;
-- Run every minute. reminded_at prevents duplicates.
create function public.send_meeting_reminders() returns void language sql security definer set search_path = public as $$
  with due as (
    update meetings set reminded_at = now() where not cancelled and reminded_at is null
      and now() >= starts_at - make_interval(mins => reminder_minutes) and now() < starts_at + interval '5 minutes'
    returning group_id, title)
  insert into alerts (user_id, group_id, kind, severity, title, body)
  select f.user_id, d.group_id, 'meeting', 'medium', 'Family meeting reminder', d.title from due d join family_members f using (group_id);
$$;
revoke execute on function public.tell_group, public.send_meeting_reminders, public.create_meeting, public.cancel_meeting, public.request_checkin, public.confirm_safe from public, anon, authenticated;
grant execute on function public.create_meeting, public.cancel_meeting, public.request_checkin, public.confirm_safe to authenticated;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('meeting-reminders', '* * * * *', 'select public.send_meeting_reminders()');
  end if;
end $$;

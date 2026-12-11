create table public.phone_safety_alerts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.family_groups(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  phone_number text not null check (phone_number ~ '^\+?[0-9]{7,15}$'),
  caller_label text not null default '' check (char_length(caller_label) <= 100),
  risk_level text not null check (risk_level in ('low','medium','high')),
  explanation text not null default '' check (char_length(explanation) <= 1500),
  assessment_source text not null default 'manual_report' check (assessment_source = 'manual_report'),
  created_at timestamptz not null default now()
);
alter table public.phone_safety_alerts enable row level security;
create policy ph_read on public.phone_safety_alerts for select to authenticated using (is_group_member(group_id));
revoke all on public.phone_safety_alerts from anon, authenticated;
grant select on public.phone_safety_alerts to authenticated;
grant all on public.phone_safety_alerts to service_role;

create function public.share_phone_alert(p_number text, p_label text, p_level text, p_explanation text)
returns void language plpgsql security definer set search_path = public as $$
declare g uuid; num text := regexp_replace(p_number, '[^0-9+]', '', 'g');
begin
  select group_id into g from family_members where user_id = auth.uid() limit 1;
  if g is null then raise exception 'Join a family first'; end if;
  if exists (select 1 from phone_safety_alerts where group_id = g and phone_number = num and risk_level = p_level and created_at > now() - interval '24 hours')
    then raise exception 'Your family was already alerted about this number today'; end if;
  insert into phone_safety_alerts (group_id, reporter_id, phone_number, caller_label, risk_level, explanation)
    values (g, auth.uid(), num, left(p_label, 100), p_level, left(p_explanation, 1500));
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body)
    select f.user_id, g, auth.uid(), 'family_alert', p_level,
      case p_level when 'high' then 'High Risk Caller' when 'medium' then 'Suspicious Caller' else 'Low Risk Indicators' end,
      num || ' was shared by a family member. Verify independently before sharing any information.'
    from family_members f join user_preferences u on u.user_id = f.user_id
    where f.group_id = g and f.user_id <> auth.uid() and u.notify_family_alerts;
end $$;
revoke execute on function public.share_phone_alert from public, anon;
grant execute on function public.share_phone_alert to authenticated;

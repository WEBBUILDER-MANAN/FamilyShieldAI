-- FamilyShield AI — initial schema
-- Every table: UUID PK, created_at/updated_at, RLS enabled.
-- Privileged cross-user writes happen only through SECURITY DEFINER functions below.

create extension if not exists pgcrypto with schema extensions;

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ───────────────────────── tables ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (phone is null or phone ~ '^[0-9+ ()-]{6,20}$'),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  notify_scam_alerts boolean not null default true,
  notify_family_alerts boolean not null default true,
  notify_circuit_breaker boolean not null default true,
  share_high_risk_with_family boolean not null default true,
  store_scan_excerpts boolean not null default true,
  retain_media boolean not null default false,
  large_text boolean not null default false,
  media_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.family_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.family_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'guardian', 'member')),
  relationship text not null default '' check (char_length(relationship) <= 40),
  can_approve_requests boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create table public.family_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.family_groups (id) on delete cascade,
  invited_by uuid not null references public.profiles (id) on delete cascade,
  invitee_email text not null check (invitee_email = lower(invitee_email) and invitee_email like '%@%'),
  relationship text not null default '' check (char_length(relationship) <= 40),
  role text not null default 'member' check (role in ('guardian', 'member')),
  can_approve_requests boolean not null default false,
  code_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (phone ~ '^[0-9+ ()-]{6,20}$'),
  relationship text not null default '' check (char_length(relationship) <= 40),
  is_emergency_contact boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.scan_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  scan_type text not null check (scan_type in ('message', 'audio', 'video')),
  input_excerpt text check (char_length(input_excerpt) <= 600),
  file_name text check (char_length(file_name) <= 200),
  risk_level text not null check (risk_level in ('low', 'medium', 'high', 'uncertain')),
  risk_score int not null check (risk_score between 0 and 100),
  result jsonb not null,
  model text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.family_groups (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('scam_warning', 'family_alert', 'emergency', 'circuit_breaker', 'system')),
  severity text not null default 'info' check (severity in ('info', 'low', 'medium', 'high')),
  title text not null check (char_length(title) between 1 and 140),
  body text not null default '' check (char_length(body) <= 2000),
  related_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.circuit_breaker_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  approver_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.family_groups (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  currency text not null default 'INR' check (currency = 'INR'),
  payee_label text not null check (char_length(payee_label) between 1 and 80),
  reason text not null check (char_length(reason) between 1 and 500),
  pressure_flags text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decision_note text check (char_length(decision_note) <= 500),
  decided_at timestamptz,
  is_simulation boolean not null default true check (is_simulation),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (approver_id <> requester_id)
);

create table public.approval_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.circuit_breaker_requests (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('created', 'approved', 'rejected', 'cancelled')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── indexes ─────────────────────────
create index on public.family_groups (owner_id);
create index on public.family_members (user_id);
create index on public.family_members (group_id);
create index on public.family_invitations (group_id);
create index on public.family_invitations (invitee_email, status);
create index on public.trusted_contacts (owner_id);
create index on public.scan_history (user_id, created_at desc);
create index on public.alerts (user_id, created_at desc);
create index on public.alerts (user_id) where read_at is null;
create index on public.circuit_breaker_requests (requester_id, created_at desc);
create index on public.circuit_breaker_requests (approver_id, status);
create index on public.circuit_breaker_requests (group_id);
create index on public.approval_history (request_id, created_at);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['profiles','user_preferences','family_groups','family_members','family_invitations',
    'trusted_contacts','scan_history','alerts','circuit_breaker_requests','approval_history']
  loop
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ───────────────────────── membership helpers (definer: avoid RLS recursion) ─────────────────────────
create or replace function public.is_group_member(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from family_members where group_id = p_group and user_id = auth.uid());
$$;

create or replace function public.is_group_owner(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from family_groups where id = p_group and owner_id = auth.uid());
$$;

create or replace function public.shares_group_with(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from family_members a join family_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

-- ───────────────────────── new user bootstrap ─────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  insert into user_preferences (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.family_groups enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invitations enable row level security;
alter table public.trusted_contacts enable row level security;
alter table public.scan_history enable row level security;
alter table public.alerts enable row level security;
alter table public.circuit_breaker_requests enable row level security;
alter table public.approval_history enable row level security;

-- profiles: self, plus people you share a family with (read-only)
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy prefs_select on public.user_preferences for select to authenticated using (user_id = auth.uid());
create policy prefs_update on public.user_preferences for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- family groups / members: visible to members; writes through RPCs only (owner may rename)
create policy groups_select on public.family_groups for select to authenticated using (public.is_group_member(id));
create policy groups_update on public.family_groups for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy members_select on public.family_members for select to authenticated using (public.is_group_member(group_id));

-- invitations: only the group owner sees them (code hash never leaves the DB through RPCs)
create policy invites_select on public.family_invitations for select to authenticated using (public.is_group_owner(group_id));
-- Column-level: the hash is never readable by clients (table-level grant must be removed for this to bite)
revoke all on public.family_invitations from anon, authenticated;
grant select (id, group_id, invited_by, invitee_email, relationship, role, can_approve_requests, status,
  expires_at, accepted_by, created_at, updated_at) on public.family_invitations to authenticated;

create policy contacts_all on public.trusted_contacts for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- scans: strictly private. Inserted by edge functions using the caller's JWT.
create policy scans_select on public.scan_history for select to authenticated using (user_id = auth.uid());
create policy scans_insert on public.scan_history for insert to authenticated with check (user_id = auth.uid());
create policy scans_delete on public.scan_history for delete to authenticated using (user_id = auth.uid());

-- alerts: recipient only. Users may create alerts for themselves; cross-user alerts via RPC.
create policy alerts_select on public.alerts for select to authenticated using (user_id = auth.uid());
create policy alerts_insert on public.alerts for insert to authenticated
  with check (user_id = auth.uid() and (sender_id is null or sender_id = auth.uid()) and kind in ('scam_warning', 'system'));
create policy alerts_update on public.alerts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy alerts_delete on public.alerts for delete to authenticated using (user_id = auth.uid());

create policy cbr_select on public.circuit_breaker_requests for select to authenticated
  using (requester_id = auth.uid() or approver_id = auth.uid());
create policy approvals_select on public.approval_history for select to authenticated
  using (exists (select 1 from public.circuit_breaker_requests r
                 where r.id = request_id and (r.requester_id = auth.uid() or r.approver_id = auth.uid())));

-- Column-level hardening: block edits to ownership columns even where an update policy exists
revoke update on public.profiles from authenticated;
grant update (full_name, phone, preferred_language) on public.profiles to authenticated;
revoke update on public.user_preferences from authenticated;
grant update (notify_scam_alerts, notify_family_alerts, notify_circuit_breaker, share_high_risk_with_family,
  store_scan_excerpts, retain_media, large_text, media_consent_at) on public.user_preferences to authenticated;
revoke update on public.family_groups from authenticated;
grant update (name) on public.family_groups to authenticated;
revoke update on public.alerts from authenticated;
grant update (read_at) on public.alerts to authenticated;

-- ───────────────────────── RPCs ─────────────────────────
create or replace function public.create_family_group(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if exists (select 1 from family_members where user_id = auth.uid()) then
    raise exception 'You already belong to a family. Leave it before creating a new one.';
  end if;
  insert into family_groups (name, owner_id) values (trim(p_name), auth.uid()) returning id into g;
  insert into family_members (group_id, user_id, role, relationship, can_approve_requests)
  values (g, auth.uid(), 'owner', 'Self', true);
  return g;
end $$;

-- Returns the plaintext one-time code once; only its hash is stored.
create or replace function public.create_family_invitation(
  p_group uuid, p_email text, p_relationship text, p_role text default 'member', p_can_approve boolean default false)
returns table (invitation_id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := gen_random_bytes(8);
  i int;
begin
  if not is_group_owner(p_group) then raise exception 'Only the family owner can invite members'; end if;
  if (select count(*) from family_invitations where group_id = p_group and status = 'pending' and family_invitations.expires_at > now()) >= 10 then
    raise exception 'Too many pending invitations';
  end if;
  v_code := '';
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % length(v_alphabet)) + 1, 1);
  end loop;
  return query
  insert into family_invitations (group_id, invited_by, invitee_email, relationship, role, can_approve_requests, code_hash)
  values (p_group, auth.uid(), lower(trim(p_email)), coalesce(p_relationship, ''), p_role, p_can_approve,
          encode(digest(v_code, 'sha256'), 'hex'))
  returning id, v_code, family_invitations.expires_at;
end $$;

-- Requires BOTH the one-time code AND that the caller's verified login email matches the invitation.
create or replace function public.accept_family_invitation(p_code text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_inv family_invitations;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select * into v_inv from family_invitations
   where code_hash = encode(digest(upper(replace(trim(p_code), '-', '')), 'sha256'), 'hex')
     and invitee_email = v_email and status = 'pending' and expires_at > now()
   for update;
  if not found then raise exception 'Invitation not found, expired, or issued to a different email address'; end if;
  if exists (select 1 from family_members where user_id = auth.uid()) then
    raise exception 'You already belong to a family. Leave it before joining another.';
  end if;
  insert into family_members (group_id, user_id, role, relationship, can_approve_requests)
  values (v_inv.group_id, auth.uid(), v_inv.role, v_inv.relationship, v_inv.can_approve_requests);
  update family_invitations set status = 'accepted', accepted_by = auth.uid() where id = v_inv.id;
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body)
  select fm.user_id, v_inv.group_id, auth.uid(), 'family_alert', 'info', 'New family member joined',
         coalesce(nullif((select full_name from profiles where id = auth.uid()), ''), 'A family member') || ' accepted your invitation.'
    from family_members fm where fm.group_id = v_inv.group_id and fm.user_id <> auth.uid();
  return v_inv.group_id;
end $$;

create or replace function public.revoke_family_invitation(p_invitation uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update family_invitations set status = 'revoked'
   where id = p_invitation and status = 'pending' and is_group_owner(group_id);
  if not found then raise exception 'Invitation not found'; end if;
end $$;

create or replace function public.update_family_member(p_member uuid, p_relationship text, p_role text, p_can_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v family_members;
begin
  select * into v from family_members where id = p_member;
  if not found or not is_group_owner(v.group_id) then raise exception 'Only the family owner can edit members'; end if;
  if v.role = 'owner' and p_role <> 'owner' then raise exception 'The owner role cannot be changed'; end if;
  if v.role <> 'owner' and p_role not in ('guardian', 'member') then raise exception 'Invalid role'; end if;
  update family_members set relationship = left(coalesce(p_relationship, ''), 40), role = p_role,
         can_approve_requests = p_can_approve where id = p_member;
end $$;

create or replace function public.remove_family_member(p_member uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v family_members;
begin
  select * into v from family_members where id = p_member;
  if not found then raise exception 'Member not found'; end if;
  if v.role = 'owner' then raise exception 'The owner cannot be removed. Delete the family instead.'; end if;
  if not (is_group_owner(v.group_id) or v.user_id = auth.uid()) then raise exception 'Not allowed'; end if;
  update circuit_breaker_requests set status = 'cancelled', decision_note = 'Approver left the family', decided_at = now()
   where group_id = v.group_id and status = 'pending' and (approver_id = v.user_id or requester_id = v.user_id);
  delete from family_members where id = p_member;
end $$;

create or replace function public.delete_family_group(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_group_owner(p_group) then raise exception 'Only the owner can delete the family'; end if;
  delete from family_groups where id = p_group;
end $$;

-- Emergency / shared alerts to everyone else in the caller's family.
create or replace function public.notify_family(p_kind text, p_severity text, p_title text, p_body text, p_related uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_group uuid; n int;
begin
  if p_kind not in ('family_alert', 'emergency', 'scam_warning') then raise exception 'Invalid alert kind'; end if;
  select group_id into v_group from family_members where user_id = auth.uid() limit 1;
  if v_group is null then return 0; end if;
  if (select count(*) from alerts where sender_id = auth.uid() and created_at > now() - interval '1 minute') > 20 then
    raise exception 'Too many alerts sent. Please wait a minute.';
  end if;
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body, related_id)
  select fm.user_id, v_group, auth.uid(), p_kind, p_severity, left(p_title, 140), left(coalesce(p_body, ''), 2000), p_related
    from family_members fm
    join user_preferences up on up.user_id = fm.user_id
   where fm.group_id = v_group and fm.user_id <> auth.uid()
     and (p_kind = 'emergency' or up.notify_family_alerts);
  get diagnostics n = row_count;
  return n;
end $$;

-- ── Family Circuit Breaker (SIMULATION ONLY — no banking connection) ──
create or replace function public.create_circuit_breaker_request(
  p_approver uuid, p_amount numeric, p_payee text, p_reason text, p_flags text[] default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_group uuid; v_id uuid; v_name text;
begin
  select a.group_id into v_group from family_members a
    join family_members b on b.group_id = a.group_id
   where a.user_id = auth.uid() and b.user_id = p_approver and b.can_approve_requests and p_approver <> auth.uid()
   limit 1;
  if v_group is null then raise exception 'Choose a trusted family member who is allowed to approve requests'; end if;
  insert into circuit_breaker_requests (requester_id, approver_id, group_id, amount, payee_label, reason, pressure_flags)
  values (auth.uid(), p_approver, v_group, p_amount, trim(p_payee), trim(p_reason), coalesce(p_flags, '{}'))
  returning id into v_id;
  insert into approval_history (request_id, actor_id, action, note) values (v_id, auth.uid(), 'created', null);
  select coalesce(nullif(full_name, ''), 'A family member') into v_name from profiles where id = auth.uid();
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body, related_id)
  values (p_approver, v_group, auth.uid(), 'circuit_breaker', 'high',
          'Approval needed: ₹' || to_char(p_amount, 'FM99,99,99,990.00'),
          v_name || ' wants to pay ' || trim(p_payee) || '. Reason: ' || left(trim(p_reason), 200), v_id);
  return v_id;
end $$;

create or replace function public.decide_circuit_breaker_request(p_request uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r circuit_breaker_requests;
begin
  if p_decision not in ('approved', 'rejected') then raise exception 'Invalid decision'; end if;
  select * into r from circuit_breaker_requests where id = p_request for update;
  if not found or r.approver_id <> auth.uid() then raise exception 'Only the designated family approver can decide'; end if;
  if r.status <> 'pending' then raise exception 'This request has already been %', r.status; end if;
  update circuit_breaker_requests set status = p_decision, decision_note = left(p_note, 500), decided_at = now() where id = p_request;
  insert into approval_history (request_id, actor_id, action, note) values (p_request, auth.uid(), p_decision, left(p_note, 500));
  -- Decision alerts respect the requester's preference (the request page always shows the outcome).
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body, related_id)
  select r.requester_id, r.group_id, auth.uid(), 'circuit_breaker', case when p_decision = 'approved' then 'info' else 'medium' end,
          case when p_decision = 'approved' then 'Request approved' else 'Request declined — please pause' end,
          coalesce(nullif(p_note, ''), case when p_decision = 'approved'
            then 'Your family member approved this simulated payment.'
            else 'Your family member asked you not to proceed. Talk to them before paying anyone.' end), p_request
   where coalesce((select notify_circuit_breaker from user_preferences where user_id = r.requester_id), true);
end $$;

create or replace function public.cancel_circuit_breaker_request(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update circuit_breaker_requests set status = 'cancelled', decided_at = now()
   where id = p_request and requester_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Request cannot be cancelled'; end if;
  insert into approval_history (request_id, actor_id, action) values (p_request, auth.uid(), 'cancelled');
end $$;

-- Function execute grants: authenticated users only
do $$
declare f text;
begin
  foreach f in array array['create_family_group(text)','create_family_invitation(uuid,text,text,text,boolean)',
    'accept_family_invitation(text)','revoke_family_invitation(uuid)','update_family_member(uuid,text,text,boolean)',
    'remove_family_member(uuid)','delete_family_group(uuid)','notify_family(text,text,text,text,uuid)',
    'create_circuit_breaker_request(uuid,numeric,text,text,text[])','decide_circuit_breaker_request(uuid,text,text)',
    'cancel_circuit_breaker_request(uuid)','is_group_member(uuid)','is_group_owner(uuid)','shares_group_with(uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ───────────────────────── Realtime ─────────────────────────
alter publication supabase_realtime add table public.alerts;
alter publication supabase_realtime add table public.circuit_breaker_requests;

-- ───────────────────────── Storage: private, per-user, size + type limited ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scan-media', 'scan-media', false, 20971520, array[
  'audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/x-wav','audio/ogg','audio/webm','audio/flac',
  'video/mp4','video/webm','video/quicktime','video/3gpp'])
on conflict (id) do nothing;

create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'scan-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_select on storage.objects for select to authenticated
  using (bucket_id = 'scan-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'scan-media' and (storage.foldername(name))[1] = auth.uid()::text);

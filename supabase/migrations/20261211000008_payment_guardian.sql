-- Additive only. Family approval is not bank authorisation; no money moves.
create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.family_groups(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null check (char_length(recipient_name) between 1 and 100),
  recipient_identifier text not null check (char_length(recipient_identifier) between 1 and 100),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  payment_reason text not null check (char_length(payment_reason) between 1 and 500),
  recipient_known boolean not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','more_information_required','cancelled','expired')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);
create index on public.payment_requests (group_id, status, created_at desc);
create table public.payment_audit_logs (
  id bigint generated always as identity primary key,
  payment_request_id uuid not null references public.payment_requests(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now()
);
create function public.can_review_payments(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from family_members where group_id = p_group and user_id = auth.uid()
    and (role = 'owner' or can_approve_requests));
$$;
alter table public.payment_requests enable row level security;
alter table public.payment_audit_logs enable row level security;
create policy pr_read on public.payment_requests for select to authenticated
  using (is_group_member(group_id) and (requester_id = auth.uid() or can_review_payments(group_id)));
create policy pa_read on public.payment_audit_logs for select to authenticated
  using (exists (select 1 from payment_requests r where r.id = payment_request_id));
revoke all on public.payment_requests, public.payment_audit_logs from anon, authenticated;
grant select on public.payment_requests, public.payment_audit_logs to authenticated;
grant all on public.payment_requests, public.payment_audit_logs to service_role;

alter table public.alerts drop constraint alerts_kind_check;
alter table public.alerts add constraint alerts_kind_check
  check (kind in ('scam_warning','family_alert','emergency','circuit_breaker','system','payment'));

create function public.create_payment_request(p_name text, p_identifier text, p_amount numeric, p_reason text, p_known boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare g uuid; r uuid;
begin
  select group_id into g from family_members where user_id = auth.uid() limit 1;
  if g is null then raise exception 'Join a family first'; end if;
  if not exists (select 1 from family_members where group_id = g and user_id <> auth.uid() and (role = 'owner' or can_approve_requests))
    then raise exception 'No other guardian can review this request'; end if;
  insert into payment_requests (group_id, requester_id, recipient_name, recipient_identifier, amount, payment_reason, recipient_known)
    values (g, auth.uid(), trim(p_name), trim(p_identifier), p_amount, trim(p_reason), p_known) returning id into r;
  insert into payment_audit_logs (payment_request_id, actor_id, action) values (r, auth.uid(), 'created');
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body, related_id)
    select user_id, g, auth.uid(), 'payment', 'high', 'Payment approval requested', 'Open the app to review.', r
    from family_members where group_id = g and user_id <> auth.uid() and (role = 'owner' or can_approve_requests);
  return r;
end $$;

-- Guardians: approved / rejected / more_information_required. Requester: pending (adds info) / cancelled.
create function public.update_payment_request(p_request uuid, p_status text, p_notes text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r payment_requests; mine boolean;
begin
  select * into r from payment_requests where id = p_request for update;
  if r.id is null or not is_group_member(r.group_id) then raise exception 'Request not found'; end if;
  mine := r.requester_id = auth.uid();
  if r.status not in ('pending','more_information_required') or r.expires_at < now() then raise exception 'Request is closed'; end if;
  if p_status in ('approved','rejected','more_information_required') then
    if mine or not can_review_payments(r.group_id) or r.status <> 'pending' then raise exception 'Not allowed'; end if;
    update payment_requests set status = p_status, reviewed_by = auth.uid(), reviewed_at = now() where id = r.id;
  elsif p_status in ('pending','cancelled') and mine then
    if p_status = 'pending' and (r.status <> 'more_information_required' or coalesce(trim(p_notes),'') = '') then raise exception 'Not allowed'; end if;
    update payment_requests set status = p_status where id = r.id;
  else raise exception 'Not allowed';
  end if;
  insert into payment_audit_logs (payment_request_id, actor_id, action, notes) values (r.id, auth.uid(), p_status, p_notes);
  insert into alerts (user_id, group_id, sender_id, kind, severity, title, body, related_id)
    select user_id, r.group_id, auth.uid(), 'payment', 'medium', 'Payment request updated', 'Open the app for details.', r.id
    from family_members where group_id = r.group_id and user_id <> auth.uid()
      and (user_id = r.requester_id or (mine and (role = 'owner' or can_approve_requests)));
end $$;
revoke execute on function public.create_payment_request, public.update_payment_request, public.can_review_payments from public, anon;
grant execute on function public.create_payment_request, public.update_payment_request, public.can_review_payments to authenticated;
alter publication supabase_realtime add table public.payment_requests;

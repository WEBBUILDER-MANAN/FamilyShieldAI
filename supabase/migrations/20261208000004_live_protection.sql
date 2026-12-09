-- Live protection:
--  1) Call Shield (Android): users report scam phone numbers. Phones download only SHA-256 hashes of numbers that
--     their own family reported, or that at least 3 different users reported, and match incoming calls ON THE DEVICE.
--     A user's incoming calls are never sent to the server.
--  2) Meeting Shield (web): live analysis of a Google Meet / Zoom / Webex call the user shares from their browser.
--     Segments are analysed and discarded; only the final summary is saved to scan history as scan_type 'meeting'.

-- ── Scan history: allow meeting summaries ──
alter table public.scan_history drop constraint if exists scan_history_scan_type_check;
alter table public.scan_history add constraint scan_history_scan_type_check
  check (scan_type in ('message', 'audio', 'video', 'meeting'));

-- ── Scam number reports ──
create table public.scam_number_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  number_e164 text not null check (number_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  number_hash text not null check (number_hash ~ '^[0-9a-f]{64}$'),
  category text not null default 'other'
    check (category in ('digital_arrest', 'impersonation', 'kyc_bank', 'investment', 'job', 'sextortion', 'other')),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (reporter_id, number_hash)
);
create index scam_number_reports_hash_idx on public.scam_number_reports (number_hash);
create index scam_number_reports_reporter_idx on public.scam_number_reports (reporter_id, created_at desc);
create trigger scam_number_reports_updated_at before update on public.scam_number_reports
  for each row execute function public.set_updated_at();

alter table public.scam_number_reports enable row level security;
-- Reporters see (and can withdraw) only their own reports, including the plain number.
create policy scam_reports_select on public.scam_number_reports for select to authenticated using (reporter_id = auth.uid());
create policy scam_reports_delete on public.scam_number_reports for delete to authenticated using (reporter_id = auth.uid());
grant select, delete on public.scam_number_reports to authenticated;

create or replace function public.report_scam_number(p_number text, p_category text default 'other', p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if p_number is null or p_number !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'Enter the full phone number, including the country code (for example +91 98765 43210)';
  end if;
  if p_category not in ('digital_arrest', 'impersonation', 'kyc_bank', 'investment', 'job', 'sextortion', 'other') then
    raise exception 'Choose a scam type';
  end if;
  if (select count(*) from scam_number_reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You have reported 20 numbers today. Please try again tomorrow.';
  end if;
  insert into scam_number_reports (reporter_id, number_e164, number_hash, category, note)
  values (auth.uid(), p_number, encode(extensions.digest(p_number, 'sha256'), 'hex'), p_category, left(trim(coalesce(p_note, '')), 200))
  on conflict (reporter_id, number_hash) do update set category = excluded.category, note = excluded.note
  returning id into v_id;
  return v_id;
end $$;

-- Hashes the phone may match against. Never returns plain numbers or who reported them (except "your family").
create or replace function public.scam_number_list()
returns table (number_hash text, reports int, family_reported boolean, category text)
language sql stable security definer set search_path = public as $$
  select r.number_hash,
         count(distinct r.reporter_id)::int as reports,
         bool_or(r.reporter_id = auth.uid() or shares_group_with(r.reporter_id)) as family_reported,
         mode() within group (order by r.category) as category
    from scam_number_reports r
   where auth.uid() is not null
   group by r.number_hash
  having count(distinct r.reporter_id) >= 3 or bool_or(r.reporter_id = auth.uid() or shares_group_with(r.reporter_id))
   order by count(distinct r.reporter_id) desc
   limit 20000
$$;

-- ── Meeting Shield rate limit (each segment is one Gemini call) ──
create table public.live_analysis_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index live_analysis_usage_user_idx on public.live_analysis_usage (user_id, created_at desc);
alter table public.live_analysis_usage enable row level security;
-- No policies and no grants: only the SECURITY DEFINER function below touches it.

create or replace function public.claim_live_analysis_slot()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if (select count(*) from live_analysis_usage where user_id = auth.uid() and created_at > now() - interval '1 minute') >= 6 then
    return false;
  end if;
  if (select count(*) from live_analysis_usage where user_id = auth.uid() and created_at > now() - interval '1 day') >= 600 then
    return false;
  end if;
  insert into live_analysis_usage (user_id) values (auth.uid());
  delete from live_analysis_usage where user_id = auth.uid() and created_at < now() - interval '2 days';
  return true;
end $$;

revoke execute on function public.report_scam_number(text, text, text) from public, anon;
revoke execute on function public.scam_number_list() from public, anon;
revoke execute on function public.claim_live_analysis_slot() from public, anon;
grant execute on function public.report_scam_number(text, text, text) to authenticated;
grant execute on function public.scam_number_list() to authenticated;
grant execute on function public.claim_live_analysis_slot() to authenticated;

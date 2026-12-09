-- Safety toolkit:
--  1) Photo / screenshot / document checks (images and PDFs) and link / QR / UPI / phone checks are saved to scan history.
--  2) Community reports for scam UPI IDs and website domains, next to the existing phone-number reports. Lookups return
--     only counts and "reported by your family", never who reported something.
--  3) Daily limits for AI features that are not tied to a stored scan (assistant chat, link checks).

-- ── Scan history types ──
alter table public.scan_history drop constraint if exists scan_history_scan_type_check;
alter table public.scan_history add constraint scan_history_scan_type_check
  check (scan_type in ('message', 'audio', 'video', 'meeting', 'photo', 'screenshot', 'document', 'link'));

-- ── Media bucket: also accept photos, screenshots and PDF documents ──
update storage.buckets set allowed_mime_types = array[
  'audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/x-wav','audio/ogg','audio/webm','audio/flac',
  'video/mp4','video/webm','video/quicktime','video/3gpp',
  'image/jpeg','image/png','image/webp','image/heic','image/heif',
  'application/pdf']
 where id = 'scan-media';

-- ── Community reports: UPI IDs and website domains ──
create table public.scam_entity_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('upi', 'domain')),
  value text not null check (char_length(value) between 3 and 255),
  value_hash text not null check (value_hash ~ '^[0-9a-f]{64}$'),
  category text not null default 'other'
    check (category in ('digital_arrest', 'impersonation', 'kyc_bank', 'investment', 'job', 'sextortion', 'shopping', 'other')),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (reporter_id, kind, value_hash)
);
create index scam_entity_reports_hash_idx on public.scam_entity_reports (kind, value_hash);
create index scam_entity_reports_reporter_idx on public.scam_entity_reports (reporter_id, created_at desc);
create trigger scam_entity_reports_updated_at before update on public.scam_entity_reports
  for each row execute function public.set_updated_at();

alter table public.scam_entity_reports enable row level security;
create policy scam_entity_select on public.scam_entity_reports for select to authenticated using (reporter_id = auth.uid());
create policy scam_entity_delete on public.scam_entity_reports for delete to authenticated using (reporter_id = auth.uid());
grant select, delete on public.scam_entity_reports to authenticated;

-- Values are normalised (lower case, trimmed) before hashing so app, server and SQL agree.
create or replace function public.normalize_scam_entity(p_kind text, p_value text)
returns text language sql immutable set search_path = public as $$
  select case
    when p_kind = 'upi' then lower(trim(p_value))
    when p_kind = 'domain' then regexp_replace(lower(trim(p_value)), '^(https?://)?(www\.)?([^/:?#]+).*$', '\3')
    when p_kind = 'phone' then regexp_replace(trim(p_value), '[^0-9+]', '', 'g')
    else null end
$$;

create or replace function public.report_scam_entity(p_kind text, p_value text, p_category text default 'other', p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_value text := normalize_scam_entity(p_kind, p_value);
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if p_kind not in ('upi', 'domain') then raise exception 'Unknown report type'; end if;
  if p_kind = 'upi' and (v_value is null or v_value !~ '^[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9.-]{1,63}$') then
    raise exception 'Enter a UPI ID like name@bank';
  end if;
  if p_kind = 'domain' and (v_value is null or v_value !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$') then
    raise exception 'Enter a website address like example.com';
  end if;
  if p_category not in ('digital_arrest', 'impersonation', 'kyc_bank', 'investment', 'job', 'sextortion', 'shopping', 'other') then
    raise exception 'Choose a scam type';
  end if;
  if (select count(*) from scam_entity_reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'You have sent 30 reports today. Please try again tomorrow.';
  end if;
  insert into scam_entity_reports (reporter_id, kind, value, value_hash, category, note)
  values (auth.uid(), p_kind, v_value, encode(extensions.digest(v_value, 'sha256'), 'hex'), p_category, left(trim(coalesce(p_note, '')), 200))
  on conflict (reporter_id, kind, value_hash) do update set category = excluded.category, note = excluded.note
  returning id into v_id;
  return v_id;
end $$;

-- How many different people reported this UPI ID / domain / phone number, and whether your family did.
create or replace function public.scam_lookup(p_kind text, p_value text)
returns table (reports int, family_reported boolean, category text)
language plpgsql stable security definer set search_path = public as $$
declare v_value text := normalize_scam_entity(p_kind, p_value); v_hash text;
begin
  if auth.uid() is null or v_value is null or v_value = '' then return; end if;
  v_hash := encode(extensions.digest(v_value, 'sha256'), 'hex');
  if p_kind = 'phone' then
    return query
      select count(distinct r.reporter_id)::int,
             coalesce(bool_or(r.reporter_id = auth.uid() or shares_group_with(r.reporter_id)), false),
             mode() within group (order by r.category)
        from scam_number_reports r where r.number_hash = v_hash;
  else
    return query
      select count(distinct r.reporter_id)::int,
             coalesce(bool_or(r.reporter_id = auth.uid() or shares_group_with(r.reporter_id)), false),
             mode() within group (order by r.category)
        from scam_entity_reports r where r.kind = p_kind and r.value_hash = v_hash;
  end if;
end $$;

-- ── Daily limits for AI features ──
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage (user_id, kind, created_at desc);
alter table public.ai_usage enable row level security;
-- No policies and no grants: only the SECURITY DEFINER function below touches it.

create or replace function public.claim_ai_slot(p_kind text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_minute int; v_day int;
begin
  if auth.uid() is null then return false; end if;
  -- Limits live here, not in the caller, so a client cannot raise them.
  select m, d into v_minute, v_day from (values ('assistant', 10, 200), ('link', 20, 300)) as l(k, m, d) where k = p_kind;
  if v_minute is null then return false; end if;
  if (select count(*) from ai_usage where user_id = auth.uid() and kind = p_kind and created_at > now() - interval '1 minute') >= v_minute then
    return false;
  end if;
  if (select count(*) from ai_usage where user_id = auth.uid() and kind = p_kind and created_at > now() - interval '1 day') >= v_day then
    return false;
  end if;
  insert into ai_usage (user_id, kind) values (auth.uid(), p_kind);
  delete from ai_usage where user_id = auth.uid() and created_at < now() - interval '2 days';
  return true;
end $$;

revoke execute on function public.normalize_scam_entity(text, text) from public, anon;
revoke execute on function public.report_scam_entity(text, text, text, text) from public, anon;
revoke execute on function public.scam_lookup(text, text) from public, anon;
revoke execute on function public.claim_ai_slot(text) from public, anon;
grant execute on function public.normalize_scam_entity(text, text) to authenticated;
grant execute on function public.report_scam_entity(text, text, text, text) to authenticated;
grant execute on function public.scam_lookup(text, text) to authenticated;
grant execute on function public.claim_ai_slot(text) to authenticated;
grant all on public.scam_entity_reports, public.ai_usage to service_role;

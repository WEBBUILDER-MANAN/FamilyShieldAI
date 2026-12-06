-- Push notifications (Firebase Cloud Messaging) so alerts reach family members when the app is closed.
--
-- Flow: a row is inserted into public.alerts (by an RPC or the user's own client)
--   → AFTER INSERT trigger queues an async HTTP call with pg_net (never blocks or fails the insert)
--   → Edge Function `send-push` checks a shared secret, loads the alert and the recipient's device tokens
--     with the service role, and sends them through FCM HTTP v1.
-- Alerts are only inserted when the recipient's notification preferences allow it (see notify_family and
-- decide_circuit_breaker_request), so push follows the same preferences as the in-app Alert Centre.
--
-- One-time setup (not in this migration, because it is project-specific and secret):
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/send-push', 'push_function_url');
--   select vault.create_secret('<random secret>', 'push_webhook_secret');   -- same value as the
--   Edge Function secret PUSH_WEBHOOK_SECRET. Until both exist the trigger does nothing.

do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net not available (%); push delivery disabled', sqlerrm;
end $$;

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null unique check (char_length(token) between 20 and 4096),
  platform text not null default 'android' check (platform in ('android')),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_devices_user_idx on public.push_devices (user_id);
create trigger push_devices_updated_at before update on public.push_devices
  for each row execute function public.set_updated_at();

alter table public.push_devices enable row level security;
create policy push_devices_select on public.push_devices for select to authenticated using (user_id = auth.uid());
create policy push_devices_delete on public.push_devices for delete to authenticated using (user_id = auth.uid());
-- No insert/update policy: registration goes through register_push_device so a token that moves to a new
-- account on a shared phone is reassigned atomically.
grant select, delete on public.push_devices to authenticated;

create or replace function public.register_push_device(p_token text, p_platform text default 'android')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if p_token is null or char_length(p_token) not between 20 and 4096 then raise exception 'Invalid device token'; end if;
  insert into push_devices (user_id, token, platform) values (auth.uid(), p_token, coalesce(p_platform, 'android'))
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now();
  -- Keep at most 10 devices per user
  delete from push_devices where user_id = auth.uid() and id not in (
    select id from push_devices where user_id = auth.uid() order by last_seen_at desc limit 10);
end $$;

create or replace function public.unregister_push_device(p_token text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from push_devices where token = p_token and user_id = auth.uid();
end $$;

revoke execute on function public.register_push_device(text, text) from public, anon;
revoke execute on function public.unregister_push_device(text) from public, anon;
grant execute on function public.register_push_device(text, text) to authenticated;
grant execute on function public.unregister_push_device(text) to authenticated;

create or replace function public.push_alert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from public.push_devices where user_id = new.user_id) then return null; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_function_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if v_url is null or v_secret is null then return null; end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('alert_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 8000);
  return null;
exception when others then
  -- Push is best-effort: an alert must never be lost because delivery could not be queued.
  raise warning 'push_alert skipped: %', sqlerrm;
  return null;
end $$;
revoke all on function public.push_alert() from public, anon, authenticated;

create trigger alerts_push after insert on public.alerts for each row execute function public.push_alert();

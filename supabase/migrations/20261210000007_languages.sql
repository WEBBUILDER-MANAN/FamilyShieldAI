-- FamilyShield AI — 15 supported languages and limits for translation / voice input.

alter table public.profiles drop constraint if exists profiles_preferred_language_check;
alter table public.profiles add constraint profiles_preferred_language_check
  check (preferred_language in ('en', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'pa', 'or', 'as', 'ur', 'ks', 'kok'));

create or replace function public.claim_ai_slot(p_kind text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_minute int; v_day int;
begin
  if auth.uid() is null then return false; end if;
  -- Limits live here, not in the caller, so a client cannot raise them.
  select m, d into v_minute, v_day
    from (values ('assistant', 10, 200), ('link', 20, 300), ('language', 20, 400)) as l(k, m, d) where k = p_kind;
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

revoke execute on function public.claim_ai_slot(text) from public, anon;
grant execute on function public.claim_ai_slot(text) to authenticated;

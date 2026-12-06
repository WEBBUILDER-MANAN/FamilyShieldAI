-- Explicit, least-privilege table grants.
-- Newer Supabase projects do not grant DML to anon/authenticated by default, while older ones grant ALL
-- (including TRUNCATE, which bypasses RLS). This migration makes both cases identical: anon gets nothing,
-- authenticated gets only what the app uses, and RLS policies still filter every row.

do $$
declare t text;
begin
  foreach t in array array['profiles','user_preferences','family_groups','family_members','family_invitations',
    'trusted_contacts','scan_history','alerts','circuit_breaker_requests','approval_history']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Read access (rows filtered by RLS)
grant select on public.profiles, public.user_preferences, public.family_groups, public.family_members,
  public.trusted_contacts, public.scan_history, public.alerts, public.circuit_breaker_requests,
  public.approval_history to authenticated;
-- Invitations: every column except code_hash
grant select (id, group_id, invited_by, invitee_email, relationship, role, can_approve_requests, status,
  expires_at, accepted_by, created_at, updated_at) on public.family_invitations to authenticated;

-- Writes the client performs directly (everything else goes through SECURITY DEFINER RPCs)
grant insert, update, delete on public.trusted_contacts to authenticated;
grant insert, delete on public.scan_history to authenticated;
grant insert, delete on public.alerts to authenticated;
grant update (read_at) on public.alerts to authenticated;
grant update (full_name, phone, preferred_language) on public.profiles to authenticated;
grant update (notify_scam_alerts, notify_family_alerts, notify_circuit_breaker, share_high_risk_with_family,
  store_scan_excerpts, retain_media, large_text, media_consent_at) on public.user_preferences to authenticated;
grant update (name) on public.family_groups to authenticated;

-- Future tables must opt in explicitly
alter default privileges in schema public revoke all on tables from anon, authenticated;

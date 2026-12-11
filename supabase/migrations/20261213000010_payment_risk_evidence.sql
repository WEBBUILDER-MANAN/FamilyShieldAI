alter table public.payment_requests add column risk jsonb, add column evidence_path text;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('payment-evidence','payment-evidence', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf'])
  on conflict (id) do nothing;
create policy pe_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-evidence' and (storage.foldername(name))[1] = auth.uid()::text);
-- Readable by the uploader, or by someone allowed to see the request it is attached to (RLS applies).
create policy pe_read on storage.objects for select to authenticated using (bucket_id = 'payment-evidence' and (
  (storage.foldername(name))[1] = auth.uid()::text
  or exists (select 1 from public.payment_requests r where r.evidence_path = storage.objects.name)));
create function public.attach_payment_evidence(p_request uuid, p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update payment_requests set evidence_path = p_path where id = p_request and requester_id = auth.uid()
    and is_group_member(group_id) and status in ('pending','more_information_required')
    and split_part(p_path, '/', 1) = auth.uid()::text;
  if not found then raise exception 'Not allowed'; end if;
end $$;
revoke execute on function public.attach_payment_evidence from public, anon;
grant execute on function public.attach_payment_evidence to authenticated;

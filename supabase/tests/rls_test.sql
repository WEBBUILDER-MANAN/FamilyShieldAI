\set ON_ERROR_STOP 1
insert into auth.users values
 ('aaaaaaaa-0000-4000-8000-000000000001','anita@x.in','{"full_name":"Anita Sharma"}'),
 ('bbbbbbbb-0000-4000-8000-000000000002','priya@x.in','{"full_name":"Priya Sharma"}'),
 ('cccccccc-0000-4000-8000-000000000003','mallory@x.in','{"full_name":"Mallory"}');

create or replace function pg_temp.act(u text, email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub',u,'email',email,'role','authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create table pg_temp.results(name text, ok bool, detail text);
grant all on pg_temp.results to authenticated, anon;

-- helper macros as DO blocks; each returns pass/fail rows
do $$
declare A uuid:='aaaaaaaa-0000-4000-8000-000000000001'; B uuid:='bbbbbbbb-0000-4000-8000-000000000002'; C uuid:='cccccccc-0000-4000-8000-000000000003';
  g uuid; code text; n int; req uuid; failed bool;
  procedure_ok bool;
begin
  -- profiles bootstrap trigger
  insert into pg_temp.results select 'trigger created profiles+prefs', (select count(*) from profiles)=3 and (select count(*) from user_preferences)=3, null;

  -- A creates family and invites priya
  perform pg_temp.act(A::text,'anita@x.in');
  g := create_family_group('Sharma Family');
  select i.code into code from create_family_invitation(g,'Priya@X.in','Daughter','guardian',true) i;
  reset role;

  -- C: direct insert into family_members
  perform pg_temp.act(C::text,'mallory@x.in');
  begin insert into family_members(group_id,user_id) values (g,C); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('attacker cannot self-insert membership', failed, null);
  -- C: correct code but wrong email
  begin perform accept_family_invitation(code); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('correct code + wrong email rejected', failed, null);
  -- C: cannot read group/members/profiles/invites
  select count(*) into n from family_members; insert into pg_temp.results values ('attacker sees no members', n=0, n::text);
  select count(*) into n from family_groups; insert into pg_temp.results values ('attacker sees no groups', n=0, n::text);
  select count(*) into n from profiles where id<>C; insert into pg_temp.results values ('attacker sees no other profiles', n=0, n::text);
  select count(*) into n from family_invitations; insert into pg_temp.results values ('attacker sees no invitations', n=0, n::text);
  -- C: cannot insert alert for A, or a scan for A
  begin insert into alerts(user_id,kind,title) values (A,'system','x'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('cannot create alert for another user', failed, null);
  begin insert into scan_history(user_id,scan_type,risk_level,risk_score,result) values (A,'message','low',1,'{}'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('cannot write another user''s scan', failed, null);
  begin insert into storage.objects(bucket_id,name) values ('scan-media', A::text||'/x.mp3'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('cannot upload into another user''s media folder', failed, null);
  begin perform create_circuit_breaker_request(A, 1000, 'x', 'y'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('non-member cannot target owner as approver', failed, null);
  begin execute 'truncate public.alerts'; failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('cannot TRUNCATE (would bypass RLS)', failed, null);
  reset role;
  perform set_config('request.jwt.claims', '', true); execute 'set local role anon';
  begin perform count(*) from profiles; failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('anonymous visitor cannot read profiles', failed, null);
  reset role;

  -- A cannot read code hash column
  perform pg_temp.act(A::text,'anita@x.in');
  update profiles set phone='+91 98765 43210' where id=A;
  insert into trusted_contacts(owner_id,name,phone) values (A,'Rahul','+91 99999 00000');
  insert into scan_history(user_id,scan_type,risk_level,risk_score,result) values (A,'message','low',5,'{}');
  update alerts set read_at=now() where user_id=A;
  update user_preferences set large_text=true where user_id=A;
  insert into pg_temp.results values ('owner can do normal app writes', true, null);
  begin perform code_hash from family_invitations; failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('owner cannot read invitation code_hash', failed, null);
  begin update profiles set id=C where id=A; failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('cannot rewrite profile id', failed, null);
  reset role;

  -- B: wrong code fails, right code (lowercase w/ dash) succeeds
  perform pg_temp.act(B::text,'priya@x.in');
  begin perform accept_family_invitation('ZZZZZZZZ'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('wrong code rejected', failed, null);
  perform accept_family_invitation(lower(substr(code,1,4)||'-'||substr(code,5)));
  select count(*) into n from family_members; insert into pg_temp.results values ('invitee joins and sees 2 members', n=2, n::text);
  select count(*) into n from profiles; insert into pg_temp.results values ('invitee sees family profiles', n=2, n::text);
  begin perform accept_family_invitation(code); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('code cannot be reused', failed, null);
  reset role;

  -- A: circuit breaker to B
  perform pg_temp.act(A::text,'anita@x.in');
  select count(*) into n from alerts where kind='family_alert'; insert into pg_temp.results values ('owner alerted that member joined', n=1, n::text);
  req := create_circuit_breaker_request(B, 185000, 'Officer Sharma', 'Aadhaar case', array['secrecy']);
  begin perform decide_circuit_breaker_request(req,'approved'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('requester cannot approve own request', failed, null);
  begin update circuit_breaker_requests set status='approved' where id=req; get diagnostics n=row_count; failed := n=0; exception when others then failed:=true; end;
  insert into pg_temp.results values ('cannot bypass RPC with direct update', failed, null);
  reset role;

  perform pg_temp.act(C::text,'mallory@x.in');
  select count(*) into n from circuit_breaker_requests; insert into pg_temp.results values ('outsider cannot see request', n=0, n::text);
  begin perform decide_circuit_breaker_request(req,'approved'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('outsider cannot decide', failed, null);
  reset role;

  perform pg_temp.act(B::text,'priya@x.in');
  select count(*) into n from alerts where kind='circuit_breaker' and related_id=req; insert into pg_temp.results values ('approver received alert', n=1, n::text);
  perform decide_circuit_breaker_request(req,'rejected','Do not pay');
  begin perform decide_circuit_breaker_request(req,'approved'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('decision is final', failed, null);
  select count(*) into n from approval_history where request_id=req; insert into pg_temp.results values ('history recorded (created+rejected)', n=2, n::text);
  n := notify_family('emergency','high','Help','Call me');
  insert into pg_temp.results values ('emergency alert reaches 1 member', n=1, n::text);
  reset role;

  perform pg_temp.act(A::text,'anita@x.in');
  select count(*) into n from alerts where kind='emergency'; insert into pg_temp.results values ('owner received emergency', n=1, n::text);
  select count(*) into n from alerts where kind='circuit_breaker' and title like 'Request declined%'; insert into pg_temp.results values ('requester told of rejection', n=1, n::text);

  -- Push notifications
  perform pg_temp.act(B::text,'priya@x.in');
  perform register_push_device('tok-priya-0123456789abcdef');
  select count(*) into n from push_devices; insert into pg_temp.results values ('device registered for self', n=1, n::text);
  begin insert into push_devices(user_id, token) values (B, 'tok-direct-0123456789abcdef'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('direct device insert blocked', failed, null);
  reset role;
  perform pg_temp.act(C::text,'mallory@x.in');
  select count(*) into n from push_devices; insert into pg_temp.results values ('others cannot see device tokens', n=0, n::text);
  perform unregister_push_device('tok-priya-0123456789abcdef');
  reset role;
  select count(*) into n from push_devices where user_id=B; insert into pg_temp.results values ('others cannot unregister my device', n=1, n::text);
  delete from net.calls;
  perform pg_temp.act(A::text,'anita@x.in');
  n := notify_family('emergency','high','Help again','Call me now');
  reset role;
  select count(*) into n from net.calls where headers->>'x-push-secret'='test-secret' and body ? 'alert_id';
  insert into pg_temp.results values ('alert to device owner queues one push', n=1, n::text);
  delete from net.calls;
  perform pg_temp.act(B::text,'priya@x.in');
  n := notify_family('emergency','high','Help from Priya','Call me');
  reset role;
  select count(*) into n from net.calls; insert into pg_temp.results values ('no push queued for user without devices', n=0, n::text);
  perform pg_temp.act(B::text,'priya@x.in');
  perform unregister_push_device('tok-priya-0123456789abcdef');
  select count(*) into n from push_devices; insert into pg_temp.results values ('user can unregister own device', n=0, n::text);

  -- Call Shield: scam number reports
  perform pg_temp.act(A::text,'anita@x.in');
  perform report_scam_number('+919000012345','digital_arrest','Fake CBI officer');
  begin perform report_scam_number('98765','other'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('number must be in +country format', failed, null);
  reset role;
  perform pg_temp.act(B::text,'priya@x.in');
  select count(*) into n from scam_number_list() where family_reported; insert into pg_temp.results values ('family member gets family-reported hash', n=1, n::text);
  select count(*) into n from scam_number_reports; insert into pg_temp.results values ('cannot read others'' plain reported numbers', n=0, n::text);
  reset role;
  perform pg_temp.act(C::text,'mallory@x.in');
  select count(*) into n from scam_number_list(); insert into pg_temp.results values ('outsider does not get 1-report number', n=0, n::text);
  perform report_scam_number('+919000012345','digital_arrest');
  perform report_scam_number('+919000012345','digital_arrest');
  select reports into n from scam_number_list(); insert into pg_temp.results values ('duplicate report from same user counts once', n=2, n::text);
  reset role;
  perform pg_temp.act(B::text,'priya@x.in');
  perform report_scam_number('+919000012345','impersonation');
  reset role;
  perform pg_temp.act(C::text,'mallory@x.in');
  select reports into n from scam_number_list(); insert into pg_temp.results values ('3 independent reports reach everyone', n=3, coalesce(n::text,'none'));
  select count(*) into n from scam_number_list() where number_hash = encode(extensions.digest('+919000012345','sha256'),'hex');
  insert into pg_temp.results values ('hash matches SHA-256 of E.164 number', n=1, n::text);
  -- Meeting Shield rate limit
  select count(*) into n from generate_series(1,8) i where claim_live_analysis_slot();
  insert into pg_temp.results values ('live analysis limited to 6 per minute', n=6, n::text);
  begin perform 1 from live_analysis_usage; failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('usage log not readable by users', failed, null);
  -- Safety toolkit: UPI / domain reports and lookups
  perform report_scam_entity('upi', ' CBI.Verify@YBL ', 'digital_arrest');
  perform report_scam_entity('domain', 'https://www.sbi-kyc-update.xyz/login', 'kyc_bank');
  select count(*) into n from scam_entity_reports where value in ('cbi.verify@ybl', 'sbi-kyc-update.xyz');
  insert into pg_temp.results values ('entity values normalised before saving', n=2, n::text);
  begin perform report_scam_entity('upi', 'not a upi id'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('invalid UPI ID rejected', failed, null);
  begin perform report_scam_entity('email', 'x@y.com'); failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('unknown report kind rejected', failed, null);
  select reports into n from scam_lookup('phone', '+91 90000 12345');
  insert into pg_temp.results values ('phone lookup counts distinct reporters', n=3, coalesce(n::text,'none'));
  select count(*) into n from generate_series(1,25) i where claim_ai_slot('link');
  insert into pg_temp.results values ('link checks limited to 20 per minute', n=20, n::text);
  select count(*) into n from generate_series(1,3) i where claim_ai_slot('anything');
  insert into pg_temp.results values ('unknown AI feature gets no slot', n=0, n::text);
  select count(*) into n from generate_series(1,25) i where claim_ai_slot('language');
  insert into pg_temp.results values ('translation / voice limited to 20 per minute', n=20, n::text);
  begin perform 1 from ai_usage; failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('AI usage log not readable by users', failed, null);
  reset role;
  perform pg_temp.act(A::text,'anita@x.in');
  select count(*) into n from scam_entity_reports; insert into pg_temp.results values ('cannot read others'' UPI/domain reports', n=0, n::text);
  select reports into n from scam_lookup('upi', 'cbi.verify@ybl');
  insert into pg_temp.results values ('lookup returns count without identities', n=1, coalesce(n::text,'none'));
  select count(*) into n from scam_lookup('upi', 'cbi.verify@ybl') where family_reported;
  insert into pg_temp.results values ('outsider report is not marked as family', n=0, n::text);
  update profiles set preferred_language = 'ta' where id = A;
  select count(*) into n from profiles where id = A and preferred_language = 'ta';
  insert into pg_temp.results values ('can choose any of the 15 languages', n=1, n::text);
  begin update profiles set preferred_language = 'xx' where id = A; failed:=false; exception when others then failed:=true; end;
  insert into pg_temp.results values ('unknown language rejected', failed, null);
  reset role;
end $$;
select case when ok then 'PASS' else 'FAIL' end as r, name, detail from pg_temp.results;

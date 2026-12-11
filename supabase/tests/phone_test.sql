\set ON_ERROR_STOP 1
insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001','a@x.in','{}'),('bbbbbbbb-0000-4000-8000-000000000002','b@x.in','{}');
insert into family_groups (id,name,owner_id) values ('11111111-0000-4000-8000-000000000001','T','aaaaaaaa-0000-4000-8000-000000000001');
insert into family_members (group_id,user_id,role) values ('11111111-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001','owner'),('11111111-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002','member') on conflict do nothing;
set request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001"}';
set role authenticated;
select share_phone_alert('+91 98765 43210','bank','high','x');
do $$ begin perform share_phone_alert('+919876543210','bank','high','x'); raise 'FAIL duplicate'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end $$;
reset role;
do $$ begin assert (select count(*) from alerts where title='High Risk Caller')=1; end $$;
select 'PHONE TESTS PASSED';

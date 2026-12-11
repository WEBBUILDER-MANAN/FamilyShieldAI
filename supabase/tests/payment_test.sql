\set ON_ERROR_STOP 1
insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001','a@x.in','{}'),('bbbbbbbb-0000-4000-8000-000000000002','b@x.in','{}'),('cccccccc-0000-4000-8000-000000000003','c@x.in','{}');
insert into family_groups (id,name,owner_id) values ('11111111-0000-4000-8000-000000000001','T','aaaaaaaa-0000-4000-8000-000000000001');
insert into family_members (group_id,user_id,role) values ('11111111-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001','owner'),('11111111-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002','member') on conflict do nothing;
set role authenticated;
set request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002"}';
select create_payment_request('Ravi','ravi@upi',500,'test',false) as r \gset
select set_config('t.r', :'r', false);
do $$ begin perform update_payment_request(current_setting('t.r')::uuid,'approved'); raise 'FAIL self-approval'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end $$;
set request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003"}';
do $$ begin assert (select count(*) from payment_requests)=0, 'outsider can read'; end $$;
set request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001"}';
select update_payment_request(:'r','approved');
do $$ begin assert (select status from payment_requests)='approved'; assert (select count(*) from payment_audit_logs)=2; end $$;
select 'PAYMENT TESTS PASSED';

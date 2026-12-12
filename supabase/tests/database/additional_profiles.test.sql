begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(24);

insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000021'), ('00000000-0000-4000-8000-000000000022');
insert into storage.objects(bucket_id,name,created_at)
values ('draft-assets','00000000-0000-4000-8000-000000000021/' || repeat('a',64) || '.png', now()-interval '2 days');

create function pg_temp.multi_doc(n text) returns jsonb language sql as $$
 select jsonb_build_object('schema',1,
  'dashboard',jsonb_build_object('name',n,'username',case when n='Original' then 'original' when n='Copy' then 'copy-test' else 'second-test' end,'domain','example.com','links','[]'::jsonb),
  'editor',jsonb_build_object('name',n,'links','[]'::jsonb,'set',jsonb_build_object('slug',case when n='Original' then 'original' when n='Copy' then 'copy-test' else 'second-test' end,'domain','example.com')))
$$;
select ok(not has_table_privilege('anon','public.additional_profile_drafts','SELECT'),'no anonymous reading');
select ok(not has_table_privilege('authenticated','public.additional_profile_drafts','INSERT'),'no bypass of create RPC');
select ok(not has_function_privilege('anon','public.create_additional_profile(uuid,text,jsonb)','EXECUTE'),'no anonymous creation');
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000021","role":"authenticated"}';
select is(public.save_profile_draft(0,pg_temp.multi_doc('Original')),1::bigint,'original remains supported');
select throws_ok($$select public.create_additional_profile('10000000-0000-4000-8000-000000000004','Conflict',pg_temp.multi_doc('Original'))$$,'PT422','This username is already taken.','same-account username collision refused');
select is(public.username_available('ORIGINAL'),false,'case-insensitive reservation');
select is(public.username_available('admin'),false,'reserved routes unavailable');
select is(public.create_additional_profile('10000000-0000-4000-8000-000000000001','Second',pg_temp.multi_doc('Second')),
 '10000000-0000-4000-8000-000000000001'::uuid,'create independent draft');
select is(public.create_additional_profile('10000000-0000-4000-8000-000000000001','Second',pg_temp.multi_doc('Second')),
 '10000000-0000-4000-8000-000000000001'::uuid,'safe creation retry');
select is(public.save_additional_profile('10000000-0000-4000-8000-000000000001',1,pg_temp.multi_doc('Changed')),2::bigint,'independent revision');
select is(public.save_additional_profile('10000000-0000-4000-8000-000000000001',1,pg_temp.multi_doc('Changed')),2::bigint,'safe save retry');
select throws_ok($$select public.save_additional_profile('10000000-0000-4000-8000-000000000001',1,pg_temp.multi_doc('Stale'))$$,'PT409','Draft revision conflict','stale save refused');
select is((select document from public.profile_drafts),pg_temp.multi_doc('Original'),'original unaffected');
select lives_ok($$select public.rename_additional_profile('10000000-0000-4000-8000-000000000001','Renamed')$$,'rename');
select is((select label from public.additional_profile_drafts),'Renamed','label persisted');
select is(public.duplicate_profile_draft(null,'10000000-0000-4000-8000-000000000002','Copy'),
 '10000000-0000-4000-8000-000000000002'::uuid,'duplicate original');
select is((select document #>> '{dashboard,username}' from public.additional_profile_drafts where label='Copy'),'','copy clears username');
select is((select document #>> '{editor,set,domain}' from public.additional_profile_drafts where label='Copy'),'','copy clears domain');
select is(public.save_additional_profile('10000000-0000-4000-8000-000000000002',1,
 jsonb_set(pg_temp.multi_doc('Copy'),'{dashboard,avatar}',to_jsonb('ps-asset:'||repeat('a',64)||'.png'))),2::bigint,'attach asset to additional profile');
select is(public.retire_unused_draft_assets(),array[]::text[],'cleanup preserves additional profile asset');
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000022","role":"authenticated"}';
select is((select count(*) from public.additional_profile_drafts),0::bigint,'other account cannot read profiles');
select throws_ok($$select public.save_additional_profile('10000000-0000-4000-8000-000000000001',2,pg_temp.multi_doc('Attack'))$$,'PT409','Draft revision conflict','other account cannot edit');
select throws_ok($$select public.duplicate_profile_draft('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','Copy')$$,'PT404','Profile unavailable','other account cannot duplicate');
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000021","role":"authenticated"}';
select lives_ok($$select public.delete_additional_profile('10000000-0000-4000-8000-000000000002',2)$$,'owner can delete additional profile');
select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);
select is((select count(*) from public.draft_asset_refs('{"dashboard":{"shop":{"products":[{"photos":[{"src":"ps-asset:one"},{"src":"ps-asset:two"}]}]}}}'::jsonb)),2::bigint,'shop photo references survive draft cleanup');

insert into auth.users(id) values ('00000000-0000-4000-8000-000000000011'), ('00000000-0000-4000-8000-000000000012');
create function pg_temp.file(k text) returns text language sql as $$select repeat(k, 64) || '.png'$$;
insert into storage.objects(bucket_id, name, created_at)
select 'draft-assets', '00000000-0000-4000-8000-000000000011/' || pg_temp.file(k),
       case when k = 'c' then now() else now() - interval '2 days' end from unnest(array['a','b','c']) as files(k);
insert into storage.objects(bucket_id, name, created_at)
values ('draft-assets', '00000000-0000-4000-8000-000000000012/' || pg_temp.file('a'), now() - interval '2 days');
create function pg_temp.doc(k text) returns jsonb language sql as $$
    select jsonb_build_object('schema',1,'dashboard',jsonb_build_object('links','[]'::jsonb),
        'editor',jsonb_build_object('links',jsonb_build_array(jsonb_build_object('thumb','ps-asset:' || pg_temp.file(k)))))
$$;
select ok(not has_function_privilege('anon','public.retire_unused_draft_assets()','EXECUTE'), 'cleanup requires sign-in');
select ok(not has_table_privilege('authenticated','public.retired_draft_assets','INSERT'), 'clients cannot mark live files directly');
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000011","role":"authenticated"}';
select is(public.save_profile_draft(0,pg_temp.doc('a')),1::bigint,'save attaches an existing thumbnail');
select is(public.retire_unused_draft_assets(),array[pg_temp.file('b')],'cleanup keeps old referenced, recent unreferenced and other-account files');
select is(public.retire_unused_draft_assets(),array[pg_temp.file('b')],'a pending delete is safe to retry');
select is(public.draft_asset_upload_name(pg_temp.file('b')),repeat('b',64)||'.1.png','restoring identical bytes uses a fresh key');
select throws_ok($$select public.save_profile_draft(1,pg_temp.doc('b'))$$,'PT410',null,'a retired key cannot become referenced again');
select throws_ok($$select public.save_profile_draft(1,pg_temp.doc('d'))$$,'PT410',null,'a missing key cannot be committed');
select is((select revision from public.profile_drafts),1::bigint,'a failed attachment preserves the previous revision');
select is(public.draft_asset_upload_name(pg_temp.file('a')),pg_temp.file('a'),'attached content keeps its original key');
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000012","role":"authenticated"}';
select is((select count(*) from public.retired_draft_assets),0::bigint,'retirement records are private');
select is(public.draft_asset_upload_name(pg_temp.file('b')),pg_temp.file('b'),'an independent account keeps its own namespace');
select * from finish();
rollback;

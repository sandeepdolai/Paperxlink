begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(19);
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000031'),('00000000-0000-4000-8000-000000000032');
create function pg_temp.pub_doc(n text, label text) returns jsonb language sql as $$
 select jsonb_build_object('schema',1,'dashboard',jsonb_build_object('username',n,'name',label,'links','[]'::jsonb),
 'editor',jsonb_build_object('name',label,'links','[]'::jsonb,'set',jsonb_build_object('slug',n)))
$$;
create function pg_temp.pub_snapshot(label text) returns jsonb language sql as $$
 select jsonb_build_object('title',label,'markup','<main>'||label||'</main>','css','','font','','noindex',true,'private_field','must not be public')
$$;
select ok(not has_table_privilege('anon','paperstish_private.published_profiles','SELECT'),'no direct anonymous read');
select ok(not has_table_privilege('authenticated','paperstish_private.published_profiles','INSERT'),'no direct write bypass');
select ok(not has_function_privilege('anon','public.publish_profile(uuid,bigint,jsonb)','EXECUTE'),'no anonymous publish');
set local role authenticated;
set local "request.jwt.claims"='{"sub":"00000000-0000-4000-8000-000000000031","role":"authenticated"}';
select is(public.save_profile_draft(0,pg_temp.pub_doc('pub-qa-one','Private draft')),1::bigint,'saved private profile');
select is(public.get_published_profile('pub-qa-one'),null::jsonb,'saving never publishes');
select throws_ok($$select public.publish_profile(null,0,pg_temp.pub_snapshot('Initial'))$$,'PT409','Save or reload the profile before publishing.','stale revision refused');
select is(public.publish_profile(null,1,pg_temp.pub_snapshot('Initial')),'pub-qa-one','publish own saved revision');
select is(public.get_published_profile('PUB-QA-ONE')->>'title','Initial','case insensitive public lookup');
select ok(not (public.get_published_profile('pub-qa-one') ? 'private_field'),'only allowlisted snapshot fields exposed');
select is(public.save_profile_draft(1,pg_temp.pub_doc('pub-qa-one','Changed privately')),2::bigint,'save new revision');
select is(public.get_published_profile('pub-qa-one')->>'title','Initial','published copy unaffected by save');
set local "request.jwt.claims"='{"sub":"00000000-0000-4000-8000-000000000032","role":"authenticated"}';
select is(public.publication_status(null),null::jsonb,'other account has no publication status for owner');
select is(public.unpublish_profile(null),false,'other account cannot unpublish owner');
select throws_ok($$select public.publish_profile(null,2,pg_temp.pub_snapshot('Other'))$$,'PT409','Save or reload the profile before publishing.','other account cannot publish owner revision');
set local "request.jwt.claims"='{"sub":"00000000-0000-4000-8000-000000000031","role":"authenticated"}';
select is(public.publish_profile(null,2,pg_temp.pub_snapshot('Updated')),'pub-qa-one','republish new revision');
reset role;
set local role anon;
select is(public.get_published_profile('pub-qa-one')->>'title','Updated','guest sees only updated published snapshot');
reset role;
set local role authenticated;
set local "request.jwt.claims"='{"sub":"00000000-0000-4000-8000-000000000031","role":"authenticated"}';
select is(public.unpublish_profile(null),true,'owner can unpublish');
select is(public.get_published_profile('pub-qa-one'),null::jsonb,'unpublished profile is no longer public');
select is((select revision from public.profile_drafts),2::bigint,'unpublish preserves saved draft');
select * from finish();
rollback;

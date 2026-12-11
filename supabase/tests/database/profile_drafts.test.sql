begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

insert into auth.users (id) values
    ('00000000-0000-4000-8000-000000000001'),
    ('00000000-0000-4000-8000-000000000002');

create function pg_temp.draft(display_name text) returns jsonb language sql as $$
    select jsonb_build_object(
        'schema', 1,
        'dashboard', jsonb_build_object('name', display_name, 'links', '[]'::jsonb),
        'editor', jsonb_build_object('name', display_name, 'links', '[]'::jsonb,
                                     'blocks', '[{"kind":"text","body":"Hello"}]'::jsonb)
    )
$$;

select ok(not has_table_privilege('anon', 'public.profile_drafts', 'SELECT'),
          'signed-out role cannot read drafts');
select ok(not has_function_privilege('anon', 'public.save_profile_draft(bigint,jsonb)', 'EXECUTE'),
          'signed-out role cannot save drafts');
select ok(not exists (
    select 1 from unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) privilege
    where has_table_privilege('authenticated', 'public.profile_drafts', privilege)
), 'signed-in clients must write through the revision-checked function');

set local role authenticated;
select throws_ok($$select public.save_profile_draft(0, pg_temp.draft('No session'))$$,
                 '42501', 'Sign in to save a draft', 'a missing identity cannot create a draft');

set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.save_profile_draft(0, pg_temp.draft('First')), 1::bigint, 'first save creates revision one');
select is(public.save_profile_draft(0, pg_temp.draft('First')), 1::bigint, 'retrying creation is idempotent');
select is((select document from public.profile_drafts), pg_temp.draft('First'), 'both draft views round-trip');
select is(public.save_profile_draft(1, pg_temp.draft('Edited')), 2::bigint, 'matching revision updates the draft');
select is(public.save_profile_draft(1, pg_temp.draft('Edited')), 2::bigint, 'retrying an acknowledged update preserves revision');
select throws_ok($$select public.save_profile_draft(1, pg_temp.draft('Stale'))$$,
                 'PT409', 'Draft revision conflict', 'a different stale edit is rejected');
select throws_ok($$select public.save_profile_draft(2, '{"schema":1,"dashboard":{"links":[]}}')$$,
                 '23514', null, 'missing editor view is rejected');
select throws_ok($$select public.save_profile_draft(2, jsonb_set(pg_temp.draft('Future'), '{schema}', '2'))$$,
                 '23514', null, 'unknown document versions are rejected');
select is((select revision from public.profile_drafts), 2::bigint, 'failed saves do not advance the revision');

set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*) from public.profile_drafts), 0::bigint, 'second account cannot see first account draft');
select is(public.save_profile_draft(0, pg_temp.draft('Second')), 1::bigint, 'second account has an independent draft');
select is((select document from public.profile_drafts), pg_temp.draft('Second'), 'second account reads only its own document');

reset role;
delete from auth.users where id = '00000000-0000-4000-8000-000000000002';
select is((select count(*) from public.profile_drafts), 1::bigint, 'removing one account removes its draft');
select is((select document from public.profile_drafts), pg_temp.draft('Edited'), 'first account draft is preserved');

select * from finish();
rollback;

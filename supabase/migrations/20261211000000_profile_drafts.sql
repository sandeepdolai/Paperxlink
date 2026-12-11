-- A draft is private and has no public URL. The two editor views are saved together.
create table public.profile_drafts (
    owner_id uuid primary key references auth.users (id) on delete cascade,
    revision bigint not null check (revision > 0),
    document jsonb not null,
    updated_at timestamptz not null default statement_timestamp(),
    constraint profile_drafts_document_v1 check ((
        document -> 'schema' = '1'::jsonb
        and jsonb_typeof(document -> 'dashboard') = 'object'
        and jsonb_typeof(document -> 'editor') = 'object'
        and jsonb_typeof(document #> '{dashboard,links}') = 'array'
        and jsonb_typeof(document #> '{editor,links}') = 'array'
        and (document - array['schema','dashboard','editor']) = '{}'::jsonb
    ) is true)
);

alter table public.profile_drafts enable row level security;
revoke all on public.profile_drafts from public, anon, authenticated;
grant select on public.profile_drafts to authenticated;
create policy read_own_draft on public.profile_drafts for select
    to authenticated using (owner_id = (select auth.uid()));

-- This is the sole client write path. Callers cannot supply an owner or a new revision.
create function public.save_profile_draft(p_expected_revision bigint, p_document jsonb)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
    caller_id uuid := auth.uid();
    saved_revision bigint;
begin
    if caller_id is null then
        raise exception 'Sign in to save a draft' using errcode = '42501';
    end if;
    if p_expected_revision is null or p_expected_revision < 0 or p_document is null then
        raise exception 'A draft document and nonnegative expected revision are required'
            using errcode = '22023';
    end if;

    if p_expected_revision = 0 then
        insert into public.profile_drafts (owner_id, revision, document)
        values (caller_id, 1, p_document)
        on conflict (owner_id) do nothing
        returning revision into saved_revision;
    else
        update public.profile_drafts
        set document = p_document, revision = revision + 1, updated_at = statement_timestamp()
        where owner_id = caller_id and revision = p_expected_revision
        returning revision into saved_revision;
    end if;
    if found then
        return saved_revision;
    end if;

    -- A response may have been lost after commit. Only acknowledge the exact next version.
    select revision into saved_revision from public.profile_drafts
    where owner_id = caller_id and revision - 1 = p_expected_revision and document = p_document;
    if found then
        return saved_revision;
    end if;
    raise exception 'Draft revision conflict' using errcode = 'PT409';
end;
$$;
revoke all on function public.save_profile_draft(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.save_profile_draft(bigint, jsonb) to authenticated;

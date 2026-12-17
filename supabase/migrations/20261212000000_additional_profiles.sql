-- Staged multi-profile foundation. The existing default draft stays readable by old clients.
-- Additional drafts are private, independently versioned, and share account-owned assets.
create table public.additional_profile_drafts (
    profile_id uuid primary key,
    owner_id uuid not null references auth.users(id) on delete cascade,
    label text not null check (label = btrim(label) and char_length(label) between 1 and 80),
    revision bigint not null default 1 check (revision > 0),
    document jsonb not null,
    created_at timestamptz not null default statement_timestamp(),
    updated_at timestamptz not null default statement_timestamp(),
    constraint additional_profile_document_v1 check ((
        document -> 'schema' = '1'::jsonb
        and jsonb_typeof(document -> 'dashboard') = 'object'
        and jsonb_typeof(document -> 'editor') = 'object'
        and jsonb_typeof(document #> '{dashboard,links}') = 'array'
        and jsonb_typeof(document #> '{editor,links}') = 'array'
        and (document - array['schema','dashboard','editor']) = '{}'::jsonb
    ) is true)
);
create index additional_profile_owner_idx on public.additional_profile_drafts(owner_id);
alter table public.additional_profile_drafts enable row level security;
revoke all on public.additional_profile_drafts from public, anon, authenticated;
grant select on public.additional_profile_drafts to authenticated;
create policy read_own_additional_profiles on public.additional_profile_drafts for select
    to authenticated using (owner_id = (select auth.uid()));
create trigger guard_additional_profile_assets before insert or update of document
    on public.additional_profile_drafts for each row execute function public.guard_draft_assets();

create function public.create_additional_profile(p_profile_id uuid, p_label text, p_document jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
    if caller is null then raise exception 'Sign in to manage profiles' using errcode = '42501'; end if;
    if p_profile_id is null or p_label is null or p_document is null then
        raise exception 'Profile ID, label and document are required' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(caller::text, 2404));
    insert into public.additional_profile_drafts(profile_id, owner_id, label, document)
    values (p_profile_id, caller, btrim(p_label), p_document)
    on conflict (profile_id) do nothing;
    if found or exists (
        select 1 from public.additional_profile_drafts
        where profile_id = p_profile_id and owner_id = caller and label = btrim(p_label)
          and revision = 1 and document = p_document
    ) then return p_profile_id; end if;
    raise exception 'Profile creation conflict' using errcode = 'PT409';
end;
$$;

create function public.save_additional_profile(p_profile_id uuid, p_expected_revision bigint, p_document jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); next_revision bigint;
begin
    if caller is null then raise exception 'Sign in to manage profiles' using errcode = '42501'; end if;
    if p_expected_revision is null or p_expected_revision < 1 or p_document is null then
        raise exception 'A document and positive expected revision are required' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(caller::text, 2404));
    update public.additional_profile_drafts set document = p_document,
        revision = revision + 1, updated_at = statement_timestamp()
    where owner_id = caller and profile_id = p_profile_id and revision = p_expected_revision
    returning revision into next_revision;
    if found then return next_revision; end if;
    select revision into next_revision from public.additional_profile_drafts
    where owner_id = caller and profile_id = p_profile_id
      and revision - 1 = p_expected_revision and document = p_document;
    if found then return next_revision; end if;
    raise exception 'Draft revision conflict' using errcode = 'PT409';
end;
$$;

create function public.rename_additional_profile(p_profile_id uuid, p_label text)
returns void language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
    if caller is null then raise exception 'Sign in to manage profiles' using errcode = '42501'; end if;
    if p_label is null then raise exception 'Profile label is required' using errcode = '22023'; end if;
    update public.additional_profile_drafts set label = btrim(p_label), updated_at = statement_timestamp()
    where profile_id = p_profile_id and owner_id = caller;
    if not found then raise exception 'Profile unavailable' using errcode = 'PT404'; end if;
end;
$$;

-- NULL source selects the original default profile. Copies never inherit a public address.
create function public.duplicate_profile_draft(p_source_id uuid, p_new_id uuid, p_label text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); source_document jsonb;
begin
    if caller is null then raise exception 'Sign in to manage profiles' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended(caller::text, 2404));
    if p_source_id is null then
        select document into source_document from public.profile_drafts where owner_id = caller;
    else
        select document into source_document from public.additional_profile_drafts
        where owner_id = caller and profile_id = p_source_id;
    end if;
    if not found then raise exception 'Profile unavailable' using errcode = 'PT404'; end if;
    source_document := jsonb_set(source_document, '{dashboard}',
        (source_document -> 'dashboard') || '{"username":"","domain":""}'::jsonb);
    source_document := jsonb_set(source_document, '{editor,set}',
        (case when jsonb_typeof(source_document #> '{editor,set}') = 'object'
            then source_document #> '{editor,set}' else '{}'::jsonb end)
            || '{"slug":"","domain":""}'::jsonb);
    return public.create_additional_profile(p_new_id, p_label, source_document);
end;
$$;

create function public.delete_additional_profile(p_profile_id uuid, p_expected_revision bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
    if caller is null then raise exception 'Sign in to manage profiles' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended(caller::text, 2404));
    delete from public.additional_profile_drafts
    where profile_id = p_profile_id and owner_id = caller and revision = p_expected_revision;
    if not found then raise exception 'Draft revision conflict' using errcode = 'PT409'; end if;
end;
$$;
revoke all on function public.create_additional_profile(uuid,text,jsonb),
    public.save_additional_profile(uuid,bigint,jsonb), public.rename_additional_profile(uuid,text),
    public.duplicate_profile_draft(uuid,uuid,text), public.delete_additional_profile(uuid,bigint)
    from public, anon, authenticated;
grant execute on function public.create_additional_profile(uuid,text,jsonb),
    public.save_additional_profile(uuid,bigint,jsonb), public.rename_additional_profile(uuid,text),
    public.duplicate_profile_draft(uuid,uuid,text), public.delete_additional_profile(uuid,bigint)
    to authenticated;

-- Do not retire an image or font that is still referenced by ANY draft on the account.
create or replace function public.retire_unused_draft_assets() returns text[]
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); keep_files text[]; batch text[];
begin
    if caller is null then raise exception 'Sign in to clean up files' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended(caller::text, 2404));
    select array(
        select public.draft_asset_refs(d.document) from (
            select document from public.profile_drafts where owner_id = caller
            union all
            select document from public.additional_profile_drafts where owner_id = caller
        ) d
    ) into keep_files;
    select array(select storage.filename(o.name) from storage.objects o
                 where o.bucket_id = 'draft-assets' and o.name like caller::text || '/%'
                   and o.created_at < now() - interval '24 hours'
                   and not (storage.filename(o.name) = any(keep_files))
                 order by o.created_at, o.name limit 50) into batch;
    insert into public.retired_draft_assets(owner_id, filename)
        select caller, f from unnest(batch) as files(f) on conflict do nothing;
    return batch;
end;
$$;

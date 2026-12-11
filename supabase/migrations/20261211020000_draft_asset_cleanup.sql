-- Keep retired keys so a delayed Storage API delete can never target a reused key.
create table public.retired_draft_assets (
    owner_id uuid not null references auth.users(id) on delete cascade,
    filename text not null,
    primary key (owner_id, filename)
);
alter table public.retired_draft_assets enable row level security;
revoke all on public.retired_draft_assets from public, anon, authenticated;
grant select on public.retired_draft_assets to authenticated;
create policy read_own_retired_assets on public.retired_draft_assets for select to authenticated
using (owner_id = (select auth.uid()));

create function public.draft_asset_upload_name(p_base text) returns text
language plpgsql stable security invoker set search_path = '' as $$
declare
    generation bigint;
begin
    if p_base is null or p_base !~ '^[0-9a-f]{64}\.(jpg|png|gif|webp|ttf|otf|woff|woff2)$' then
        raise exception 'Invalid asset name' using errcode = '22023';
    end if;
    select max(case when filename = p_base then 0 else split_part(filename, '.', 2)::bigint end)
    into generation from public.retired_draft_assets
    where owner_id = (select auth.uid()) and filename like split_part(p_base, '.', 1) || '.%'
      and filename like '%.' || split_part(p_base, '.', 2);
    if generation is null then return p_base; end if;
    return split_part(p_base, '.', 1) || '.' || (generation + 1) || '.' || split_part(p_base, '.', 2);
end;
$$;

alter policy insert_own_draft_assets on storage.objects with check (
    bucket_id = 'draft-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]+/[0-9a-f]{64}(\.[1-9][0-9]{0,8})?\.(jpg|png|gif|webp|ttf|otf|woff|woff2)$'
    and not exists (select 1 from public.retired_draft_assets r where r.owner_id = (select auth.uid())
                    and r.filename = storage.filename(storage.objects.name))
);
create policy delete_retired_draft_assets on storage.objects for delete to authenticated using (
    bucket_id = 'draft-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.retired_draft_assets r where r.owner_id = (select auth.uid())
                and r.filename = storage.filename(storage.objects.name))
);

-- Keep this list aligned with the draft-assets.js media fields. Free text can contain a filename.
create function public.draft_asset_refs(doc jsonb) returns setof text
language sql immutable set search_path = '' as $$
    select distinct substr(value #>> '{}', 10)
    from unnest(array[
        '$.dashboard.avatar', '$.dashboard.editorWall.img', '$.dashboard.content[*] ? (@.type == "Image").value',
        '$.editor.image', '$.editor.logo', '$.editor.cfont', '$.editor.wall.img',
        '$.editor.links[*].thumb', '$.editor.links[*].icon', '$.editor.socials[*].icon',
        '$.editor.blocks[*].img', '$.editor.blocks[*].thumb'
    ]) as paths(path)
    cross join lateral jsonb_path_query(doc, paths.path::jsonpath) as matches(value)
    where jsonb_typeof(value) = 'string' and starts_with(value #>> '{}', 'ps-asset:')
$$;

create function public.guard_draft_assets() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 2404));
    if exists (
        select 1 from public.draft_asset_refs(new.document) as refs(filename)
        where exists (select 1 from public.retired_draft_assets r
                      where r.owner_id = new.owner_id and r.filename = refs.filename)
           or not exists (select 1 from storage.objects o where o.bucket_id = 'draft-assets'
                          and o.name = new.owner_id::text || '/' || refs.filename)
    ) then
        raise exception 'A draft file needs to be uploaded again' using errcode = 'PT410';
    end if;
    return new;
end;
$$;
create trigger guard_draft_assets before insert or update of document on public.profile_drafts
for each row execute function public.guard_draft_assets();

create function public.retire_unused_draft_assets() returns text[]
language plpgsql security definer set search_path = '' as $$
declare
    caller uuid := auth.uid();
    keep_files text[];
    batch text[];
begin
    if caller is null then raise exception 'Sign in to clean up files' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended(caller::text, 2404));
    select array(select public.draft_asset_refs(d.document)
                 from public.profile_drafts d where d.owner_id = caller) into keep_files;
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
revoke all on function public.draft_asset_refs(jsonb), public.guard_draft_assets(),
    public.draft_asset_upload_name(text), public.retire_unused_draft_assets() from public, anon, authenticated;
grant execute on function public.draft_asset_upload_name(text), public.retire_unused_draft_assets() to authenticated;

-- Public snapshots are deliberately separate from private drafts.
-- Publishing is explicit, revision checked, and restricted to the claimed username.
create table paperstish_private.published_profiles (
  owner_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid,
  username text primary key references paperstish_private.username_claims(username),
  draft_revision bigint not null check (draft_revision > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object'),
  published_at timestamptz not null default now(),
  unique nulls not distinct (owner_id, profile_id)
);
alter table paperstish_private.published_profiles enable row level security;
revoke all on paperstish_private.published_profiles from public, anon, authenticated;

create function paperstish_private.publish_profile(p_profile_id uuid, p_expected_revision bigint, p_snapshot jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  r bigint;
  d jsonb;
  slug text;
begin
  if u is null then raise exception 'Sign in to publish.' using errcode='42501'; end if;
  if p_profile_id is null then
    select revision, document into r,d from public.profile_drafts where owner_id=u for update;
  else
    select revision, document into r,d from public.additional_profile_drafts where owner_id=u and profile_id=p_profile_id for update;
  end if;
  if r is null or r is distinct from p_expected_revision then
    raise exception 'Save or reload the profile before publishing.' using errcode='PT409';
  end if;
  slug := lower(btrim(coalesce(nullif(d #>> '{dashboard,username}',''),d #>> '{editor,set,slug}','')));
  if not paperstish_private.username_valid(slug) or not exists(
    select 1 from paperstish_private.username_claims c where c.username=slug and c.owner_id=u and c.profile_id is not distinct from p_profile_id
  ) then raise exception 'Choose and save a username first.' using errcode='PT422'; end if;
  if p_snapshot is null or jsonb_typeof(p_snapshot) is distinct from 'object'
    or jsonb_typeof(p_snapshot->'markup') is distinct from 'string'
    or jsonb_typeof(p_snapshot->'title') is distinct from 'string'
    or jsonb_typeof(p_snapshot->'css') is distinct from 'string'
    or jsonb_typeof(p_snapshot->'font') is distinct from 'string'
    or jsonb_typeof(p_snapshot->'noindex') is distinct from 'boolean'
    or char_length(p_snapshot->>'title')>200
    or char_length(p_snapshot->>'css')>50000
    or octet_length(p_snapshot::text)>25165824
  then raise exception 'Published page is too large or invalid.' using errcode='PT422'; end if;
  -- Serialize publication and unpublication on the saved draft row.
  insert into paperstish_private.published_profiles(owner_id,profile_id,username,draft_revision,snapshot)
  values(u,p_profile_id,slug,r,jsonb_build_object('markup',p_snapshot->'markup','title',p_snapshot->'title','css',p_snapshot->'css','font',p_snapshot->'font','noindex',p_snapshot->'noindex'))
  on conflict (owner_id,profile_id) do update set username=excluded.username,draft_revision=excluded.draft_revision,snapshot=excluded.snapshot,published_at=now();
  return slug;
end;
$$;

create function paperstish_private.unpublish_profile(p_profile_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); n integer;
begin
  if u is null then raise exception 'Sign in to unpublish.' using errcode='42501'; end if;
  if p_profile_id is null then
    perform 1 from public.profile_drafts where owner_id=u for update;
  else
    perform 1 from public.additional_profile_drafts where owner_id=u and profile_id=p_profile_id for update;
  end if;
  delete from paperstish_private.published_profiles where owner_id=u and profile_id is not distinct from p_profile_id;
  get diagnostics n = row_count;
  return n>0;
end;
$$;

create function paperstish_private.publication_status(p_profile_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('username',username,'revision',draft_revision,'published_at',published_at)
  from paperstish_private.published_profiles where owner_id=auth.uid() and profile_id is not distinct from p_profile_id
$$;

create function paperstish_private.get_published_profile(p_username text)
returns jsonb language sql stable security definer set search_path='' as $$
  select snapshot from paperstish_private.published_profiles where username=lower(p_username)
$$;

create function paperstish_private.remove_deleted_publication()
returns trigger language plpgsql security definer set search_path='' as $$
declare id uuid;
begin
  if tg_table_name='additional_profile_drafts' then id:=old.profile_id; end if;
  delete from paperstish_private.published_profiles where owner_id=old.owner_id and profile_id is not distinct from id;
  return old;
end;
$$;
create trigger remove_default_publication after delete on public.profile_drafts
for each row execute function paperstish_private.remove_deleted_publication();
create trigger remove_additional_publication after delete on public.additional_profile_drafts
for each row execute function paperstish_private.remove_deleted_publication();

revoke all on function paperstish_private.publish_profile(uuid,bigint,jsonb), paperstish_private.unpublish_profile(uuid), paperstish_private.publication_status(uuid), paperstish_private.get_published_profile(text), paperstish_private.remove_deleted_publication() from public,anon,authenticated;
grant usage on schema paperstish_private to anon,authenticated;
grant execute on function paperstish_private.publish_profile(uuid,bigint,jsonb),paperstish_private.unpublish_profile(uuid),paperstish_private.publication_status(uuid) to authenticated;
grant execute on function paperstish_private.get_published_profile(text) to anon,authenticated;

create function public.publish_profile(p_profile_id uuid,p_expected_revision bigint,p_snapshot jsonb) returns text
language sql security invoker set search_path='' as $$ select paperstish_private.publish_profile(p_profile_id,p_expected_revision,p_snapshot) $$;
create function public.unpublish_profile(p_profile_id uuid) returns boolean
language sql security invoker set search_path='' as $$ select paperstish_private.unpublish_profile(p_profile_id) $$;
create function public.publication_status(p_profile_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$ select paperstish_private.publication_status(p_profile_id) $$;
create function public.get_published_profile(p_username text) returns jsonb
language sql stable security invoker set search_path='' as $$ select paperstish_private.get_published_profile(p_username) $$;
revoke all on function public.publish_profile(uuid,bigint,jsonb),public.unpublish_profile(uuid),public.publication_status(uuid),public.get_published_profile(text) from public,anon,authenticated;
grant execute on function public.publish_profile(uuid,bigint,jsonb),public.unpublish_profile(uuid),public.publication_status(uuid) to authenticated;
grant execute on function public.get_published_profile(text) to anon,authenticated;

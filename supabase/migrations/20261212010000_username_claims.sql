-- Username reservations are permanent until an explicit release policy is implemented.
-- The canonical URL key is case insensitive. Drafts never grant public access.
create schema if not exists paperstish_private;
revoke all on schema paperstish_private from public, anon, authenticated;
create table paperstish_private.username_claims (
    username text primary key check (username ~ '^[a-z0-9_-]{3,30}$'),
    owner_id uuid references auth.users(id) on delete set null,
    profile_id uuid,
    claimed_at timestamptz not null default now()
);
alter table paperstish_private.username_claims enable row level security;
revoke all on paperstish_private.username_claims from public, anon, authenticated;

create function paperstish_private.username_valid(p_name text) returns boolean
language sql immutable set search_path = '' as $$
    select coalesce(p_name ~ '^[a-z0-9_-]{3,30}$' and p_name not in
        ('admin','api','app','assets','auth','callback','dashboard','editor','help','home','index','login','logout','my-page','pricing','privacy','profile','profile-editor','register','resources','settings','signin','signup','static','support','terms','www'), false)
$$;

create function paperstish_private.reserve_username(p_owner uuid, p_profile uuid, p_document jsonb)
returns void language plpgsql set search_path = '' as $$
declare
    dashboard_name text := lower(btrim(coalesce(p_document #>> '{dashboard,username}', '')));
    editor_name text := lower(btrim(coalesce(p_document #>> '{editor,set,slug}', '')));
    chosen text;
begin
    if dashboard_name <> '' and editor_name <> '' and dashboard_name <> editor_name then
        raise exception 'Username fields do not match.' using errcode = 'PT422';
    end if;
    chosen := coalesce(nullif(dashboard_name,''),nullif(editor_name,''));
    if chosen is null then return; end if;
    if p_owner is null or not paperstish_private.username_valid(chosen) then
        raise exception 'Invalid or reserved username.' using errcode = 'PT422';
    end if;
    -- The unique primary key serializes claims, including simultaneous requests.
    insert into paperstish_private.username_claims(username, owner_id, profile_id)
    values(chosen,p_owner,p_profile) on conflict(username) do nothing;
    if not exists(select 1 from paperstish_private.username_claims c
        where c.username=chosen and c.owner_id=p_owner and c.profile_id is not distinct from p_profile) then
        raise exception 'This username is already taken.' using errcode = 'PT422';
    end if;
end;
$$;

create function paperstish_private.claim_profile_username()
returns trigger language plpgsql security definer set search_path = '' as $$
declare profile uuid;
begin
    if tg_table_name = 'additional_profile_drafts' then profile := new.profile_id; end if;
    perform paperstish_private.reserve_username(new.owner_id, profile, new.document);
    return new;
end;
$$;
revoke all on function paperstish_private.username_valid(text),
    paperstish_private.reserve_username(uuid,uuid,jsonb),
    paperstish_private.claim_profile_username() from public, anon, authenticated;

-- Prevent a write between the backfill and trigger installation.
do $$
declare d record;
begin
    lock table public.profile_drafts, public.additional_profile_drafts in share row exclusive mode;
    for d in select owner_id, null::uuid as profile_id, document from public.profile_drafts
        union all select owner_id, profile_id, document from public.additional_profile_drafts
    loop
        perform paperstish_private.reserve_username(d.owner_id,d.profile_id,d.document);
    end loop;
-- AFTER avoids ghost reservations on INSERT ... ON CONFLICT DO NOTHING.
create trigger reserve_default_profile_username after insert or update of document on public.profile_drafts
for each row execute function paperstish_private.claim_profile_username();
create trigger reserve_additional_profile_username after insert or update of document on public.additional_profile_drafts
for each row execute function paperstish_private.claim_profile_username();
end;
$$;

create function paperstish_private.username_available(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare normalized text := lower(btrim(coalesce(p_name,'')));
begin
    if auth.uid() is null then raise exception 'Sign in to check a username.' using errcode='42501'; end if;
    return paperstish_private.username_valid(normalized)
        and not exists(select 1 from paperstish_private.username_claims where username=normalized);
end;
$$;
revoke all on function paperstish_private.username_available(text) from public, anon, authenticated;
grant usage on schema paperstish_private to authenticated;
grant execute on function paperstish_private.username_available(text) to authenticated;
create function public.username_available(p_name text) returns boolean
language sql stable security invoker set search_path = '' as $$
    select paperstish_private.username_available(p_name);
$$;
revoke all on function public.username_available(text) from public, anon, authenticated;
grant execute on function public.username_available(text) to authenticated;

-- Only the Worker knows the raw service secret. Seed the digest outside source control.
create table paperstish_private.domain_service_key (
 singleton boolean primary key default true check(singleton), digest bytea not null
);
create table paperstish_private.custom_domains (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid references auth.users(id) on delete set null,
 profile_id uuid,
 hostname text not null check (length(hostname)<=241 and hostname ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z]{2,63}$'),
 challenge uuid not null default gen_random_uuid(),
 state text not null default 'pending' check(state in ('pending','reserved','connected','removing')),
 created_at timestamptz not null default now(), checked_at timestamptz, verified_at timestamptz,
 lease uuid, lease_until timestamptz
);
create unique index domain_per_profile on paperstish_private.custom_domains(owner_id,profile_id)
 nulls not distinct where owner_id is not null;
-- A pending challenge never prevents the actual DNS owner from starting.
create unique index domain_claim on paperstish_private.custom_domains(hostname) where state <> 'pending';
alter table paperstish_private.custom_domains enable row level security;
alter table paperstish_private.domain_service_key enable row level security;
revoke all on paperstish_private.custom_domains,paperstish_private.domain_service_key from public,anon,authenticated;

create function paperstish_private.domain_command(p_key text,p_action text,p_profile uuid,p_host text,p_id uuid,p_lease uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid();
 d paperstish_private.custom_domains;
 slug text;
begin
 if not exists(select 1 from paperstish_private.domain_service_key where digest=pg_catalog.sha256(convert_to(p_key,'UTF8'))) then
  raise exception 'Unauthorized' using errcode='42501';
 end if;
 if p_action='queue' and u is null then
  delete from paperstish_private.custom_domains where state='pending' and
   (owner_id is null or created_at < now()-interval '48 hours') and coalesce(lease_until,now())<=now();
  return (select coalesce(jsonb_agg(q.id),'[]'::jsonb) from (
    select id from paperstish_private.custom_domains
    where state<>'pending' and coalesce(lease_until,now())<=now() and
     (checked_at is null or checked_at < now()-case when state='connected' then interval '6 hours' else interval '5 minutes' end)
    order by checked_at nulls first limit 6
  ) q);
 end if;
 if p_action in ('start','status','lock','disconnect') then
  if u is null then raise exception 'Sign in' using errcode='42501'; end if;
  if p_action='start' then
   if not exists(select 1 from paperstish_private.published_profiles where owner_id=u and profile_id is not distinct from p_profile) then
    raise exception 'Publish this profile first.' using errcode='PT422';
   end if;
   insert into paperstish_private.custom_domains(owner_id,profile_id,hostname) values(u,p_profile,p_host)
    on conflict do nothing;
  end if;
  select * into d from paperstish_private.custom_domains where owner_id=u and profile_id is not distinct from p_profile for update;
  if d.id is null then return null; end if;
  if (p_action='start' and d.hostname<>p_host) or (p_action in ('lock','disconnect') and d.id is distinct from p_id) then
   raise exception 'Reload the connection.' using errcode='PT409';
  end if;
 else
  select * into d from paperstish_private.custom_domains where id=p_id for update;
  if d.id is null then return null; end if;
  if p_action<>'refresh' and (d.lease is null or d.lease is distinct from p_lease or d.lease_until<=now()) then
   raise exception 'Lease expired' using errcode='PT409';
  end if;
 end if;
 if p_action in ('lock','disconnect','refresh') then
  if d.lease_until>now() or (p_action='lock' and d.checked_at>now()-interval '10 seconds') then
   raise exception 'Check in progress' using errcode='PT429';
  end if;
  if p_action='disconnect' and d.state='pending' then
   delete from paperstish_private.custom_domains where id=d.id;
   return null;
  end if;
  update paperstish_private.custom_domains set lease=gen_random_uuid(),lease_until=now()+interval '90 seconds',checked_at=now(),
   state=case when p_action='disconnect' or owner_id is null or
    (profile_id is not null and not exists(select 1 from public.additional_profile_drafts a where a.owner_id=d.owner_id and a.profile_id=d.profile_id))
    or (state='reserved' and coalesce(verified_at,created_at)<now()-interval '7 days')
    then 'removing' else state end where id=d.id returning * into d;
 elsif p_action='remove' and d.state='removing' then
  delete from paperstish_private.custom_domains where id=d.id;
  return null;
 elsif p_action='reserve' and d.state='pending' then
  begin
   update paperstish_private.custom_domains set state='reserved' where id=d.id returning * into d;
  exception when unique_violation then raise exception 'Already connected' using errcode='PT409';
  end;
 elsif p_action in ('activate','pause','release') then
  update paperstish_private.custom_domains set lease=null,lease_until=null,
   state=case when p_action='activate' and state='reserved' then 'connected'
              when p_action='pause' and state='connected' then 'reserved' else state end,
   verified_at=case when p_action='activate' then now() else verified_at end
   where id=d.id returning * into d;
 elsif p_action not in ('start','status') then raise exception 'Unknown operation'; end if;
 select username into slug from paperstish_private.published_profiles where owner_id=d.owner_id and profile_id is not distinct from d.profile_id;
 return jsonb_build_object('id',d.id,'hostname',d.hostname,'state',d.state,'challenge',d.challenge,'username',slug,
    'lease',case when p_action in ('refresh','lock','disconnect','reserve') then d.lease end);
end;
$$;
create function public.domain_command(p_key text,p_action text,p_profile uuid default null,p_host text default null,p_id uuid default null,p_lease uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select paperstish_private.domain_command(p_key,p_action,p_profile,p_host,p_id,p_lease)
$$;
-- Always join the current publication, never a draft or a cached username.
create function paperstish_private.resolve_custom_domain(p_host text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('username',p.username,'published_at',p.published_at)
 from paperstish_private.custom_domains d join paperstish_private.published_profiles p
 on p.owner_id=d.owner_id and p.profile_id is not distinct from d.profile_id
 where d.state='connected' and d.hostname=p_host and d.verified_at>now()-interval '36 hours'
$$;
create function public.resolve_custom_domain(p_host text) returns jsonb language sql stable security invoker set search_path='' as $$
 select paperstish_private.resolve_custom_domain(p_host)
$$;
revoke all on function public.domain_command(text,text,uuid,text,uuid,uuid),paperstish_private.domain_command(text,text,uuid,text,uuid,uuid),
 public.resolve_custom_domain(text),paperstish_private.resolve_custom_domain(text) from public,anon,authenticated;
grant execute on function public.domain_command(text,text,uuid,text,uuid,uuid),paperstish_private.domain_command(text,text,uuid,text,uuid,uuid),
 public.resolve_custom_domain(text),paperstish_private.resolve_custom_domain(text) to anon,authenticated;

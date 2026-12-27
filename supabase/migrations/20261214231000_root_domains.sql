-- Existing custom domains continue using Pages. A root rewrite has no Pages binding.
alter table paperstish_private.custom_domains
 add column delivery text not null default 'pages' check(delivery in ('pages','rewrite')),
 drop constraint custom_domains_hostname_check,
 add constraint custom_domains_hostname_check check (
   length(hostname)<=241 and hostname ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
   and (delivery='rewrite' or hostname like '%.%.%')
 );
create or replace function paperstish_private.domain_command(p_key text,p_action text,p_profile uuid,p_host text,p_id uuid,p_lease uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid();
 d paperstish_private.custom_domains;
 slug text;
begin
 if not exists(select 1 from paperstish_private.domain_service_key where digest=pg_catalog.sha256(convert_to(p_key,'UTF8'))) then
  raise exception 'Unauthorized' using errcode='42501';
 end if;
 -- Only the domain Worker can look up a rewrite. Old URLs cannot follow a new claim.
 if p_action='root_lookup' and u is null then
  select * into d from paperstish_private.custom_domains
   where id=p_id and delivery='rewrite' and state in ('reserved','connected') and owner_id is not null;
  if d.id is null then return null; end if;
  return jsonb_build_object('hostname',d.hostname,'profile',paperstish_private.resolve_custom_domain(d.hostname));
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
 if p_action in ('start','start_root','status','lock','disconnect') then
  if u is null then raise exception 'Sign in' using errcode='42501'; end if;
  if p_action in ('start','start_root') then
   if not exists(select 1 from paperstish_private.published_profiles where owner_id=u and profile_id is not distinct from p_profile) then
    raise exception 'Publish this profile first.' using errcode='PT422';
   end if;
   insert into paperstish_private.custom_domains(owner_id,profile_id,hostname,delivery)
    values(u,p_profile,p_host,case when p_action='start_root' then 'rewrite' else 'pages' end)
    on conflict do nothing;
  end if;
  select * into d from paperstish_private.custom_domains where owner_id=u and profile_id is not distinct from p_profile for update;
  if d.id is null then return null; end if;
  if (p_action in ('start','start_root') and (d.hostname<>p_host or (p_action='start_root')<>(d.delivery='rewrite'))) or (p_action in ('lock','disconnect') and d.id is distinct from p_id) then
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
 elsif p_action not in ('start','start_root','status') then raise exception 'Unknown operation'; end if;
 select username into slug from paperstish_private.published_profiles where owner_id=d.owner_id and profile_id is not distinct from d.profile_id;
 return jsonb_build_object('id',d.id,'hostname',d.hostname,'state',d.state,'delivery',d.delivery,'challenge',d.challenge,'username',slug,
    'lease',case when p_action in ('refresh','lock','disconnect','reserve') then d.lease end);
end;
$$;

-- Cookie-free analytics: no IP address, persistent visitor ID or raw referrer.
create table paperstish_private.analytics_secret (
 singleton boolean primary key default true check(singleton),
 token_hash bytea not null
);
alter table paperstish_private.analytics_secret enable row level security;
revoke all on paperstish_private.analytics_secret from public,anon,authenticated;
create table paperstish_private.analytics_visits (
 id uuid primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 profile_id uuid,
 seen_at timestamptz not null default now(),
 source text not null check(source in ('Direct / unknown','Instagram','Facebook','YouTube','Google','TikTok','X','LinkedIn','Other website')),
 country text not null check(country ~ '^[A-Z]{2}$'),
 device text not null check(device in ('Mobile','Tablet','Desktop','Unknown'))
);
create index analytics_visits_owner_date on paperstish_private.analytics_visits(owner_id,profile_id,seen_at);
create index analytics_visits_date on paperstish_private.analytics_visits(seen_at);
alter table paperstish_private.analytics_visits enable row level security;
revoke all on paperstish_private.analytics_visits from public,anon,authenticated;
create table paperstish_private.analytics_clicks (
 visit_id uuid not null references paperstish_private.analytics_visits(id) on delete cascade,
 link_key text not null check(char_length(link_key) between 1 and 80),
 link_label text not null check(char_length(link_label)<=160),
 clicked_at timestamptz not null default now(),
 primary key(visit_id,link_key)
);
alter table paperstish_private.analytics_clicks enable row level security;
revoke all on paperstish_private.analytics_clicks from public,anon,authenticated;
create function paperstish_private.analytics_authorized(p_token text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from paperstish_private.analytics_secret
 where singleton and token_hash=pg_catalog.sha256(pg_catalog.convert_to(coalesce(p_token,''),'UTF8')))
$$;
create function paperstish_private.record_analytics_view(p_token text,p_slug text,p_visit uuid,p_source text,p_country text,p_device text) returns boolean
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not paperstish_private.analytics_authorized(p_token) then raise exception 'Analytics ingestion denied' using errcode='42501'; end if;
 insert into paperstish_private.analytics_visits(id,owner_id,profile_id,source,country,device)
 select p_visit,owner_id,profile_id,p_source,p_country,p_device from paperstish_private.published_profiles where username=p_slug
 on conflict(id) do nothing;
 get diagnostics n=row_count;
 return n=1;
end;
$$;
create function paperstish_private.record_analytics_click(p_token text,p_slug text,p_visit uuid,p_link_key text,p_label text) returns boolean
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not paperstish_private.analytics_authorized(p_token) then raise exception 'Analytics ingestion denied' using errcode='42501'; end if;
 insert into paperstish_private.analytics_clicks(visit_id,link_key,link_label)
 select v.id,p_link_key,left(coalesce(p_label,''),160)
 from paperstish_private.analytics_visits v join paperstish_private.published_profiles p
 on p.owner_id=v.owner_id and p.profile_id is not distinct from v.profile_id
 where v.id=p_visit and p.username=p_slug and v.seen_at>=now()-interval '24 hours'
 on conflict(visit_id,link_key) do nothing;
 get diagnostics n=row_count;
 return n=1;
end;
$$;
create function paperstish_private.analytics_summary(p_profile_id uuid,p_days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); first_day date; last_day date:=(now() at time zone 'UTC')::date; result jsonb;
begin
 if u is null then raise exception 'Sign in to view analytics' using errcode='42501'; end if;
 if p_days is null or p_days not in (7,30,90) then raise exception 'Invalid date range' using errcode='22023'; end if;
 if p_profile_id is not null and not exists(select 1 from public.additional_profile_drafts where owner_id=u and profile_id=p_profile_id) then raise exception 'Profile unavailable' using errcode='42501'; end if;
 first_day:=last_day-(p_days-1);
 with visits as materialized (
 select * from paperstish_private.analytics_visits where owner_id=u and profile_id is not distinct from p_profile_id and seen_at>=first_day::timestamp at time zone 'UTC'
 ), clicks as materialized (
 select c.* from paperstish_private.analytics_clicks c join visits v on v.id=c.visit_id
 ), days as (
 select first_day+i as day from generate_series(0,p_days-1) i
 ), daily as (
 select day, (select count(*) from visits where (seen_at at time zone 'UTC')::date=day) as views,
 (select count(*) from clicks where (clicked_at at time zone 'UTC')::date=day) as clicks from days
 )
 select jsonb_build_object(
 'views',(select count(*) from visits),
 'clicks',(select count(*) from clicks),
 'clicked_visits',(select count(distinct visit_id) from clicks),
 'unique_visitors',null,
 'daily',(select jsonb_agg(to_jsonb(daily) order by day) from daily),
 'sources',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select source as label,count(*) as count from visits group by source)x),'[]'::jsonb),
 'countries',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select country as label,count(*) as count from visits group by country)x),'[]'::jsonb),
 'devices',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select device as label,count(*) as count from visits group by device)x),'[]'::jsonb),
 'links',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select link_key as key,max(link_label) as label,count(*) as count from clicks group by link_key)x),'[]'::jsonb)
 ) into result;
 return result;
end;
$$;
create function paperstish_private.prune_analytics(p_token text) returns bigint
language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
 if not paperstish_private.analytics_authorized(p_token) then raise exception 'Analytics ingestion denied' using errcode='42501'; end if;
 delete from paperstish_private.analytics_visits where seen_at < now()-interval '90 days';
 get diagnostics n=row_count;
 return n;
end;
$$;
create function paperstish_private.delete_profile_analytics() returns trigger
language plpgsql security definer set search_path='' as $$
declare deleted_profile uuid;
begin
 if tg_table_name='additional_profile_drafts' then deleted_profile:=old.profile_id; end if;
 delete from paperstish_private.analytics_visits v where v.owner_id=old.owner_id and v.profile_id is not distinct from deleted_profile;
 return old;
end;
$$;
create trigger delete_default_analytics after delete on public.profile_drafts for each row execute function paperstish_private.delete_profile_analytics();
create trigger delete_additional_analytics after delete on public.additional_profile_drafts for each row execute function paperstish_private.delete_profile_analytics();
revoke all on function paperstish_private.analytics_authorized(text),paperstish_private.record_analytics_view(text,text,uuid,text,text,text),paperstish_private.record_analytics_click(text,text,uuid,text,text),paperstish_private.analytics_summary(uuid,integer),paperstish_private.prune_analytics(text),paperstish_private.delete_profile_analytics() from public,anon,authenticated;
grant execute on function paperstish_private.record_analytics_view(text,text,uuid,text,text,text),paperstish_private.record_analytics_click(text,text,uuid,text,text),paperstish_private.prune_analytics(text) to anon,authenticated;
grant execute on function paperstish_private.analytics_summary(uuid,integer) to authenticated;
create function public.record_analytics_view(p_token text,p_slug text,p_visit uuid,p_source text,p_country text,p_device text) returns boolean language sql security invoker set search_path='' as $$ select paperstish_private.record_analytics_view(p_token,p_slug,p_visit,p_source,p_country,p_device) $$;
create function public.record_analytics_click(p_token text,p_slug text,p_visit uuid,p_link_key text,p_label text) returns boolean language sql security invoker set search_path='' as $$ select paperstish_private.record_analytics_click(p_token,p_slug,p_visit,p_link_key,p_label) $$;
create function public.analytics_summary(p_profile_id uuid,p_days integer) returns jsonb language sql stable security invoker set search_path='' as $$ select paperstish_private.analytics_summary(p_profile_id,p_days) $$;
create function public.prune_analytics(p_token text) returns bigint language sql security invoker set search_path='' as $$ select paperstish_private.prune_analytics(p_token) $$;
revoke all on function public.record_analytics_view(text,text,uuid,text,text,text),public.record_analytics_click(text,text,uuid,text,text),public.analytics_summary(uuid,integer),public.prune_analytics(text) from public,anon,authenticated;
grant execute on function public.record_analytics_view(text,text,uuid,text,text,text),public.record_analytics_click(text,text,uuid,text,text),public.prune_analytics(text) to anon,authenticated;
grant execute on function public.analytics_summary(uuid,integer) to authenticated;

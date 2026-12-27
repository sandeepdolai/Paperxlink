-- Retain a per-profile HMAC only for the existing visit retention period.
-- The six-argument endpoint remains usable by older workers during rollout.
alter table paperstish_private.analytics_visits add column visitor_hash text
 check (visitor_hash ~ '^[A-Za-z0-9_-]{43}$');

create function paperstish_private.record_analytics_view(p_token text,p_slug text,p_visit uuid,p_source text,p_country text,p_device text,p_visitor text) returns boolean
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not paperstish_private.analytics_authorized(p_token) then raise exception 'Analytics ingestion denied' using errcode='42501'; end if;
 insert into paperstish_private.analytics_visits(id,owner_id,profile_id,source,country,device,visitor_hash)
 select p_visit,owner_id,profile_id,p_source,p_country,p_device,p_visitor from paperstish_private.published_profiles where username=p_slug
 on conflict(id) do nothing;
 get diagnostics n=row_count;
 return n=1;
end;
$$;

create function public.record_analytics_view(p_token text,p_slug text,p_visit uuid,p_source text,p_country text,p_device text,p_visitor text)
returns boolean language sql security invoker set search_path='' as $$
 select paperstish_private.record_analytics_view(p_token,p_slug,p_visit,p_source,p_country,p_device,p_visitor)
$$;
revoke all on function public.record_analytics_view(text,text,uuid,text,text,text,text),
 paperstish_private.record_analytics_view(text,text,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.record_analytics_view(text,text,uuid,text,text,text,text),
 paperstish_private.record_analytics_view(text,text,uuid,text,text,text,text) to anon,authenticated;

create or replace function paperstish_private.analytics_summary(p_profile_id uuid,p_days integer) returns jsonb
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
 select day,coalesce(v.views,0) as views,coalesce(c.clicks,0) as clicks,
 case when v.views>0 and v.measured=0 then null else coalesce(v.visitors,0) end as unique_visitors,
 coalesce(v.measured,0) as measured_views
 from days left join (
  select (seen_at at time zone 'UTC')::date as day,count(*) as views,
         count(visitor_hash) as measured,count(distinct visitor_hash) as visitors from visits group by 1
 ) v using(day) left join (
  select (clicked_at at time zone 'UTC')::date as day,count(*) as clicks from clicks group by 1
 ) c using(day)
 )
 select jsonb_build_object(
 'views',(select count(*) from visits),
 'clicks',(select count(*) from clicks),
 'clicked_visits',(select count(distinct visit_id) from clicks),
 'unique_visitors',(select case when count(*)>0 and count(visitor_hash)=0 then null else count(distinct visitor_hash) end from visits),
 'measured_views',(select count(visitor_hash) from visits),
 'daily',(select jsonb_agg(to_jsonb(daily) order by day) from daily),
 'sources',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select source as label,count(*) as count from visits group by source)x),'[]'::jsonb),
 'countries',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select country as label,count(*) as count from visits group by country)x),'[]'::jsonb),
 'devices',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select device as label,count(*) as count from visits group by device)x),'[]'::jsonb),
 'links',coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc,x.label) from (select link_key as key,max(link_label) as label,count(*) as count from clicks group by link_key)x),'[]'::jsonb)
 ) into result;
 return result;
end;
$$;

create table public.creative_library_assets (
 id text primary key check (id ~ '^[0-9a-f]{32}$'),
 kind text not null check (kind in ('stickers','icons')),
 title text not null check (char_length(title) between 1 and 160),
 tier text not null check (tier in ('free','plus')),
 keywords text not null default '' check (char_length(keywords)<=4000),
 url text unique not null check (url ~ '^https://res[.]cloudinary[.]com/cmtfrr9s/image/upload/v[0-9]+/[A-Za-z0-9_/-]+[.](png|jpe?g|webp|gif)$' and char_length(url)<=500),
 published boolean not null default false,
 search_vector tsvector generated always as (to_tsvector('simple'::regconfig,title||' '||keywords)) stored
);
alter table public.creative_library_assets enable row level security;
revoke all on public.creative_library_assets from public,anon,authenticated;
grant select on public.creative_library_assets to authenticated;
grant select,insert,update,delete on public.creative_library_assets to service_role;
create policy creative_library_read on public.creative_library_assets for select to authenticated using (published and (select auth.uid()) is not null);
create index creative_library_search on public.creative_library_assets using gin(search_vector) where published;
create index creative_library_browse on public.creative_library_assets(kind,title,id) where published;
create function public.search_creative_library(p_kind text,p_query text default '',p_offset integer default 0)
returns table(id text,kind text,title text,tier text,url text)
language sql stable security invoker set search_path='' as $$
 with terms as (
  select case when count(*)=0 then null else pg_catalog.to_tsquery('simple'::regconfig,string_agg(quote_literal(t)||':*',' & ')) end as q
  from (select distinct t from pg_catalog.regexp_split_to_table(lower(left(coalesce(p_query,''),120)), '[^[:alnum:]]+') as s(t) where t<>'' limit 8) x
 )
 select a.id,a.kind,a.title,a.tier,a.url from public.creative_library_assets a cross join terms
 where a.published and a.kind=p_kind and (terms.q is null or a.search_vector @@ terms.q)
 order by case when lower(a.title)=lower(trim(p_query)) then 0 else 1 end,
 case when terms.q is null then 0 else pg_catalog.ts_rank(a.search_vector,terms.q) end desc,a.title,a.id
 limit 60 offset greatest(0,least(coalesce(p_offset,0),10000))
$$;
revoke all on function public.search_creative_library(text,text,integer) from public,anon;
grant execute on function public.search_creative_library(text,text,integer) to authenticated;
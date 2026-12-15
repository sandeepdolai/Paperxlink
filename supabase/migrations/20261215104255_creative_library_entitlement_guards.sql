-- Guard official Cloudinary references at the database boundary, including direct RPC and table writes.
create function paperstish_private.creative_library_urls(doc jsonb)
returns text[] language sql immutable set search_path='' as $$
 select coalesce(array_agg(distinct v order by v),'{}'::text[])
 from (select value #>> '{}' as v from jsonb_path_query(doc,'$.** ? (@.type() == "string")') as j(value)) s
 where starts_with(v,'https://res.cloudinary.com/cmtfrr9s/image/upload/')
$$;
create function paperstish_private.assert_creative_library_access(u uuid, refs text[])
returns void language plpgsql stable set search_path='' as $$
begin
 if cardinality(refs)=0 then return; end if;
 if u is null or cardinality(refs)>100 or exists(
  select 1 from unnest(refs) r(url)
  left join public.creative_library_assets a on a.url=r.url where a.id is null
 ) then raise exception 'Unknown or unavailable library asset.' using errcode='PT422'; end if;
 if exists(select 1 from public.creative_library_assets a where a.url=any(refs) and a.tier='plus')
 and not exists(select 1 from paperstish_private.account_subscription s
   where s.owner_id=u and s.plan in ('Plus','Studio') and s.status in ('active','ending') and s.period_end>now())
 then raise exception 'PaperStish Plus is required to save or publish premium library assets.' using errcode='PT402'; end if;
end $$;
create function paperstish_private.guard_creative_library_draft()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform paperstish_private.assert_creative_library_access(new.owner_id,paperstish_private.creative_library_urls(new.document));
 return new;
end $$;
create function paperstish_private.guard_creative_library_publication()
returns trigger language plpgsql security definer set search_path='' as $$
declare doc jsonb; refs text[];
begin
 if new.profile_id is null then
  select document into doc from public.profile_drafts where owner_id=new.owner_id;
 else
  select document into doc from public.additional_profile_drafts where owner_id=new.owner_id and profile_id=new.profile_id;
 end if;
 refs:=paperstish_private.creative_library_urls(doc);
 perform paperstish_private.assert_creative_library_access(new.owner_id,refs);
 new.snapshot:=new.snapshot||jsonb_build_object('library_urls',to_jsonb(refs));
 return new;
end $$;
revoke all on function paperstish_private.creative_library_urls(jsonb),paperstish_private.assert_creative_library_access(uuid,text[]),paperstish_private.guard_creative_library_draft(),paperstish_private.guard_creative_library_publication() from public,anon,authenticated;
create trigger creative_library_draft_guard before insert or update of document on public.profile_drafts for each row execute function paperstish_private.guard_creative_library_draft();
create trigger creative_library_additional_guard before insert or update of document on public.additional_profile_drafts for each row execute function paperstish_private.guard_creative_library_draft();
create trigger creative_library_publication_guard before insert or update of snapshot on paperstish_private.published_profiles for each row execute function paperstish_private.guard_creative_library_publication();
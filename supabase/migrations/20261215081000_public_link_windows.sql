-- Evaluate schedules at read time, before any HTML reaches a visitor.
-- Plain snapshots and the private editor document remain unchanged.
create function paperstish_private.visible_link_windows(markup text, at_ms bigint)
returns text language sql immutable strict security invoker set search_path='' as $$
 select coalesce(string_agg(
   case when n%2=1 then part
     when left(part,60) ~ '^<!--window:[0-9]{1,16}:[0-9]{1,16}-->' then
       case when split_part(part,':',2)::bigint <= at_ms
                 and split_part(split_part(part,':',3),'-->',1)::bigint > at_ms
            then substr(part,strpos(part,'-->')+3) else '' end
     else '' end, '' order by n),'')
 from string_to_table(markup,'<!--ps-time-->') with ordinality as fragments(part,n)
$$;
revoke all on function paperstish_private.visible_link_windows(text,bigint) from public, anon, authenticated;

create or replace function paperstish_private.get_published_profile(p_username text)
returns jsonb language sql stable security definer set search_path='' as $$
 select case when strpos(snapshot->>'markup','<!--ps-time-->')=0 then snapshot
   else jsonb_set(snapshot,'{markup}',to_jsonb(paperstish_private.visible_link_windows(
     snapshot->>'markup',floor(extract(epoch from statement_timestamp())*1000)::bigint))) end
 from paperstish_private.published_profiles where username=lower(p_username)
$$;

do $$
declare sample text := 'A<!--ps-time--><!--window:100:200--><li>one</li><!--ps-time--><!--ps-time--><!--window:200:300--><li>two</li><!--ps-time-->B';
begin
 if paperstish_private.visible_link_windows(sample,99) <> 'AB'
 or paperstish_private.visible_link_windows(sample,100) <> 'A<li>one</li>B'
 or paperstish_private.visible_link_windows(sample,200) <> 'A<li>two</li>B'
 or paperstish_private.visible_link_windows(sample,300) <> 'AB'
 or paperstish_private.visible_link_windows('A<!--ps-time-->bad<!--ps-time-->B',100) <> 'AB'
 then raise exception 'Link visibility boundary test failed'; end if;
end $$;

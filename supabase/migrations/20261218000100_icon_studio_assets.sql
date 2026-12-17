-- Include icon backgrounds and saved artwork in owner checks and file retention.
create or replace function public.draft_asset_refs(doc jsonb) returns setof text
language sql immutable set search_path = '' as $$
 select distinct substr(value #>> '{}', 10)
 from unnest(array[
  '$.dashboard.shop.products[*].photos[*].src',
  '$.dashboard.avatar', '$.dashboard.editorWall.img', '$.dashboard.content[*] ? (@.type == "Image").value',
  '$.editor.image', '$.editor.logo', '$.editor.cfont', '$.editor.wall.img',
  '$.editor.links[*].iconBackground', '$.editor.socials[*].iconBackground',
  '$.editor.savedIcons[*].icon', '$.editor.savedIcons[*].iconBackground',
  '$.editor.links[*].thumb', '$.editor.links[*].icon', '$.editor.socials[*].icon',
  '$.editor.blocks[*].img', '$.editor.blocks[*].thumb', '$.editor.stickers[*].src',
  '$.editor.alexandrite.items[*] ? (@.kind == "image").src'
 ]) as paths(path)
 cross join lateral jsonb_path_query(doc, paths.path::jsonpath) as matches(value)
 where jsonb_typeof(value) = 'string' and starts_with(value #>> '{}', 'ps-asset:')
$$;

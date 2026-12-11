insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('draft-assets', 'draft-assets', false, 10485760,
        array['image/jpeg','image/png','image/gif','image/webp','font/ttf','font/otf','font/woff','font/woff2']);

create policy read_own_draft_assets on storage.objects for select to authenticated
using (bucket_id = 'draft-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy insert_own_draft_assets on storage.objects for insert to authenticated
with check (bucket_id = 'draft-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
            and name ~ '^[0-9a-f-]+/[0-9a-f]{64}\.(jpg|png|gif|webp|ttf|otf|woff|woff2)$');

-- Product photos live in the public "shop" bucket, in a folder named after the shop's id.
-- Anyone can view them (they appear on the website); only the shop's owner can add or remove them.
-- (Supabase Storage only, so the in-memory tests skip this file.)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop', 'shop', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "shop photos: owner adds" on storage.objects for insert to authenticated
  with check (bucket_id = 'shop' and (storage.foldername(name))[1] = (select public.current_business_id())::text);
create policy "shop photos: owner replaces" on storage.objects for update to authenticated
  using (bucket_id = 'shop' and (storage.foldername(name))[1] = (select public.current_business_id())::text);
create policy "shop photos: owner removes" on storage.objects for delete to authenticated
  using (bucket_id = 'shop' and (storage.foldername(name))[1] = (select public.current_business_id())::text);
-- Public buckets serve files by URL without a select policy; this one lets the owner list their own folder.
create policy "shop photos: owner lists" on storage.objects for select to authenticated
  using (bucket_id = 'shop' and (storage.foldername(name))[1] = (select public.current_business_id())::text);

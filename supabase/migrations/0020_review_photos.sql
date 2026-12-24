-- (Supabase Storage only, so the in-memory tests skip this file.)
-- A customer's review photo goes in shop/reviews/<their tracking code>/, only while they may still review
create policy "review photos: customer adds" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'shop' and (storage.foldername(name))[1] = 'reviews'
    and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$' and public._can_review(((storage.foldername(name))[2])::uuid));

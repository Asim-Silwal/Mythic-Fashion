-- Each colour can have its own photo. On the website, picking a colour shows its photo.
-- (A path in the "shop" storage bucket, like the product's photos.)

alter table public.product_colours add column photo text check (photo is null or length(photo) <= 300);
grant update (photo) on public.product_colours to authenticated;

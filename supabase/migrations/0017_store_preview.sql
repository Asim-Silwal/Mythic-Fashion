-- Owner preview: the signed-in owner can see the shop with every product that has a photo,
-- even ones not switched on for the website yet. Visitors still see only website products.

drop function public.shop_catalog();

create function public.shop_catalog(p_preview boolean default false) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with b as (select * from public.businesses order by store_public desc, created_at limit 1),
  v as (select b.id, p_preview and b.owner_user_id = auth.uid() as preview from b)
  select jsonb_build_object(
    'preview', v.preview,
    'shop', jsonb_build_object('name', b.name, 'phone', b.phone, 'address', b.address, 'free_delivery_min', b.free_delivery_min),
    'slides', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'photo', s.photo, 'headline', s.headline, 'line', s.line,
                 'button', s.button, 'link', s.link) order by s.sort, s.created_at), '[]'::jsonb)
               from public.hero_slides s where s.business_id = b.id),
    'products', (select coalesce(jsonb_agg(jsonb_build_object(
                   'id', p.id, 'slug', p.slug, 'name', p.name, 'price', p.price_per_piece, 'description', p.description,
                   'category', p.category, 'tag', p.tag, 'photos', to_jsonb(p.photos), 'on_website', p.on_website,
                   'colours', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'hex', c.hex,
                                 'stock', least(c.stock, 50), 'photo', c.photo) order by c.sort, c.name), '[]'::jsonb)
                               from public.product_colours c where c.product_id = p.id)
                 ) order by p.sort, p.created_at), '[]'::jsonb)
                 from public.products p
                 where p.business_id = b.id and (p.on_website or (v.preview and cardinality(p.photos) > 0)))
  )
  from b join v on v.id = b.id
$$;
revoke all on function public.shop_catalog(boolean) from public;
grant execute on function public.shop_catalog(boolean) to anon, authenticated;

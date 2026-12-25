-- Deals on the home page: the owner picks which discount codes the website shows. Hidden codes still work at checkout.

alter table public.discount_codes add column on_website boolean not null default false;
grant update (on_website) on public.discount_codes to authenticated;

create or replace function public.shop_catalog(p_preview boolean default false) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with b as (select * from public.businesses where id = public._shop_id()),
  v as (select b.id, p_preview and b.owner_user_id = auth.uid() as preview from b)
  select jsonb_build_object(
    'preview', v.preview,
    'shop', jsonb_build_object('name', b.name, 'phone', b.phone, 'address', b.address, 'free_delivery_min', b.free_delivery_min,
      'snow_on', b.snow_on, 'messenger_url', b.messenger_url, 'intro_headline', b.intro_headline, 'intro_line', b.intro_line,
      'hero_image', b.hero_image),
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
                 where p.business_id = b.id and (p.on_website or (v.preview and cardinality(p.photos) > 0))),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.first_name, 'area', r.area, 'rating', r.rating,
                  'body', r.body, 'photo', r.photo, 'products', to_jsonb(r.product_ids), 'at', r.created_at) order by r.created_at desc), '[]'::jsonb)
                from (select * from public.reviews where business_id = b.id and status = 'approved' order by created_at desc limit 40) r),
    -- Only codes a customer can use today, smallest minimum first
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('code', d.code, 'kind', d.kind, 'value', d.value, 'min_order', d.min_order)
                order by d.min_order, d.value), '[]'::jsonb)
              from public.discount_codes d
              where d.business_id = b.id and d.on_website and d.active
                and (d.ends_on is null or d.ends_on >= public.np_today())
                and (d.max_uses is null or d.uses < d.max_uses))
  )
  from b join v on v.id = b.id
$$;

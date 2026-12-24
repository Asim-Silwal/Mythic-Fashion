-- The shop website: which shop it shows, free delivery, product links, hero slides,
-- and one public read of everything a visitor may see.

-- ---------------------------------------------------------------- shop settings
alter table public.businesses
  add column store_public boolean not null default false,
  -- Orders of at least this much ship free inside Kathmandu Valley
  add column free_delivery_min integer not null default 799 check (free_delivery_min between 0 and 1000000);
grant update (free_delivery_min) on public.businesses to authenticated;

-- One app, one shop: the website shows the shop marked here, else the first shop.
update public.businesses set store_public = true
where id = (select id from public.businesses order by created_at limit 1);

-- ---------------------------------------------------------------- product links (/p/<slug>)
create function public._slugify(t text) returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(translate(t, '’''', '')), '[^a-z0-9]+', '-', 'g')), ''), 'product')
$$;

alter table public.products add column slug text check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- A product gets its link once, from its name. Renaming keeps the old link, so shared links keep working.
create function public._product_slug() returns trigger language plpgsql set search_path = '' as $$
declare base text; n integer := 1;
begin
  if new.slug is not null then return new; end if;
  base := left(public._slugify(new.name), 60);
  new.slug := base;
  while exists (select 1 from public.products p where p.business_id = new.business_id and p.slug = new.slug and p.id <> new.id) loop
    n := n + 1; new.slug := base || '-' || n;
  end loop;
  return new;
end $$;
create trigger product_slug before insert or update on public.products for each row execute function public._product_slug();
update public.products set slug = null;  -- fires the trigger for every existing product
alter table public.products alter column slug set not null;
create unique index products_slug on public.products (business_id, slug);

-- ---------------------------------------------------------------- hero slideshow
create table public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.current_business_id() references public.businesses(id) on delete cascade,
  photo text not null check (length(photo) <= 300),
  headline text not null default '' check (length(headline) <= 80),
  line text not null default '' check (length(line) <= 160),
  button text not null default '' check (length(button) <= 30),
  -- Where the button goes on the website, such as /shop/ladies
  link text not null default '/' check (link ~ '^/[a-zA-Z0-9/_\-?=&#.]*$' and length(link) <= 200),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index hero_slides_business on public.hero_slides (business_id, sort);
alter table public.hero_slides enable row level security;
revoke all on public.hero_slides from anon, authenticated;
grant select, insert, delete on public.hero_slides to authenticated;
grant update (photo, headline, line, button, link, sort) on public.hero_slides to authenticated;
create policy "own slides: read" on public.hero_slides for select to authenticated
  using (business_id = (select public.current_business_id()));
create policy "own slides: add" on public.hero_slides for insert to authenticated
  with check (business_id = (select public.current_business_id()));
create policy "own slides: edit" on public.hero_slides for update to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));
create policy "own slides: remove" on public.hero_slides for delete to authenticated
  using (business_id = (select public.current_business_id()));

-- ---------------------------------------------------------------- what visitors may see
-- Shop name and contact, free delivery, slides and the products switched on for the website.
-- Never costs, sales or anything about orders. Stock is capped so the exact count stays private.
create function public.shop_catalog() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with b as (select * from public.businesses order by store_public desc, created_at limit 1)
  select jsonb_build_object(
    'shop', jsonb_build_object('name', b.name, 'phone', b.phone, 'address', b.address, 'free_delivery_min', b.free_delivery_min),
    'slides', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'photo', s.photo, 'headline', s.headline, 'line', s.line,
                 'button', s.button, 'link', s.link) order by s.sort, s.created_at), '[]'::jsonb)
               from public.hero_slides s where s.business_id = b.id),
    'products', (select coalesce(jsonb_agg(jsonb_build_object(
                   'id', p.id, 'slug', p.slug, 'name', p.name, 'price', p.price_per_piece, 'description', p.description,
                   'category', p.category, 'tag', p.tag, 'photos', to_jsonb(p.photos),
                   'colours', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'hex', c.hex,
                                 'stock', least(c.stock, 50), 'photo', c.photo) order by c.sort, c.name), '[]'::jsonb)
                               from public.product_colours c where c.product_id = p.id)
                 ) order by p.sort, p.created_at), '[]'::jsonb)
                 from public.products p where p.business_id = b.id and p.on_website)
  )
  from b
$$;
revoke all on function public.shop_catalog() from public;
grant execute on function public.shop_catalog() to anon, authenticated;

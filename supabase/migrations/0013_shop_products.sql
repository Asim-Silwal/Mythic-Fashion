-- Products for the website: description, category, a tag, photos, a place on the page,
-- and colours with their own stock. Nothing shows on the website until on_website is on.

alter table public.products
  add column description text not null default '' check (length(description) <= 2000),
  add column category text not null default 'ladies' check (category in ('ladies', 'men', 'kids', 'unisex')),
  add column tag text check (tag in ('best_seller', 'new')),
  add column on_website boolean not null default false,
  add column sort integer not null default 0,
  -- Paths in the "shop" storage bucket, first one is the card photo
  add column photos text[] not null default '{}' check (cardinality(photos) <= 8);

grant update (description, category, tag, on_website, sort, photos) on public.products to authenticated;

create table public.product_colours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.current_business_id() references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  hex text not null default '#cccccc' check (hex ~ '^#[0-9a-f]{6}$'),
  stock integer not null default 0 check (stock between 0 and 100000),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index product_colours_name on public.product_colours (product_id, lower(trim(name)));
create index product_colours_product on public.product_colours (product_id, sort);

alter table public.product_colours enable row level security;
revoke all on public.product_colours from anon, authenticated;
grant select, insert, delete on public.product_colours to authenticated;
grant update (name, hex, stock, sort) on public.product_colours to authenticated;

create policy "own colours: read" on public.product_colours for select to authenticated
  using (business_id = (select public.current_business_id()));
create policy "own colours: add" on public.product_colours for insert to authenticated
  with check (business_id = (select public.current_business_id())
    and exists (select 1 from public.products p where p.id = product_id and p.business_id = (select public.current_business_id())));
create policy "own colours: edit" on public.product_colours for update to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));
create policy "own colours: remove" on public.product_colours for delete to authenticated
  using (business_id = (select public.current_business_id()));

-- A product on the website always has a price and a photo. It goes on only with a colour in stock;
-- if every colour sells out later it stays on, showing "Sold out".
create function public._website_ready() returns trigger language plpgsql set search_path = '' as $$
begin
  if not new.on_website then return new; end if;
  if new.price_per_piece <= 0 then raise exception 'Add a selling price before showing it on the website'; end if;
  if cardinality(new.photos) = 0 then raise exception 'Add at least one photo before showing it on the website'; end if;
  if (tg_op = 'INSERT' or not old.on_website)
     and not exists (select 1 from public.product_colours c where c.product_id = new.id and c.stock > 0) then
    raise exception 'Add a colour with stock before showing it on the website';
  end if;
  return new;
end $$;
create trigger website_ready before insert or update of on_website, price_per_piece, photos on public.products
  for each row execute function public._website_ready();

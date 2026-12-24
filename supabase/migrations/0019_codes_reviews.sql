-- Stage 5 of the shop: discount codes, real reviews after delivery, the Messenger button and the snow switch.

-- ---------------------------------------------------------------- shop settings
alter table public.businesses
  add column snow_on boolean not null default true,
  -- Where "Message us" goes, such as https://m.me/mythicfashion
  add column messenger_url text not null default ''
    check (messenger_url = '' or messenger_url ~ '^https://(m\.me|ig\.me|(www\.)?facebook\.com|(www\.)?instagram\.com)/[A-Za-z0-9._/?=&-]+$');
grant update (snow_on, messenger_url) on public.businesses to authenticated;

-- ---------------------------------------------------------------- discount codes
create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.current_business_id() references public.businesses(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{3,20}$'),
  kind text not null check (kind in ('amount', 'percent')),
  value integer not null check (value > 0),
  min_order integer not null default 0 check (min_order >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  ends_on date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 90)
);
create unique index discount_codes_code on public.discount_codes (business_id, code);
alter table public.discount_codes enable row level security;
revoke all on public.discount_codes from anon, authenticated;
grant select, insert, delete on public.discount_codes to authenticated;
grant update (active, ends_on, max_uses, min_order) on public.discount_codes to authenticated;
create policy "own codes: read" on public.discount_codes for select to authenticated using (business_id = (select public.current_business_id()));
create policy "own codes: add" on public.discount_codes for insert to authenticated with check (business_id = (select public.current_business_id()));
create policy "own codes: edit" on public.discount_codes for update to authenticated
  using (business_id = (select public.current_business_id())) with check (business_id = (select public.current_business_id()));
create policy "own codes: remove" on public.discount_codes for delete to authenticated using (business_id = (select public.current_business_id()));

alter table public.orders add column discount_code text not null default '';

-- What a code takes off this many rupees of socks, or why it can't be used. Used by the cart and by the order itself.
create function public._code_discount(p_business uuid, p_code text, p_items integer, out discount integer, out message text, out code_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare c public.discount_codes;
begin
  discount := 0;
  select * into c from public.discount_codes where business_id = p_business and code = upper(trim(coalesce(p_code, '')));
  if not found or not c.active then message := 'That code isn''t valid'; return; end if;
  if c.ends_on is not null and c.ends_on < public.np_today() then message := 'That code has ended'; return; end if;
  if c.max_uses is not null and c.uses >= c.max_uses then message := 'That code has been fully used'; return; end if;
  if p_items < c.min_order then message := format('This code works on orders of Rs %s or more', c.min_order); return; end if;
  discount := least(p_items, case when c.kind = 'amount' then c.value else round(p_items * c.value / 100.0)::integer end);
  code_id := c.id;
end $$;
revoke all on function public._code_discount(uuid, text, integer) from public, anon, authenticated;

create function public.check_code(p_code text, p_items integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('discount', d.discount, 'message', d.message, 'code', upper(trim(coalesce(p_code, ''))))
  from public._code_discount(public._shop_id(), left(p_code, 30), greatest(0, coalesce(p_items, 0))) d
$$;
revoke all on function public.check_code(text, integer) from public;
grant execute on function public.check_code(text, integer) to anon, authenticated;

-- ---------------------------------------------------------------- place_web_order, now with a code
drop function public.place_web_order(text, uuid, text, text, text, text, text, text, jsonb, integer, boolean);
create function public.place_web_order(p_key text, p_id uuid, p_name text, p_phone text, p_branch text, p_area text,
  p_address text, p_note text, p_items jsonb, p_rate integer, p_valley boolean, p_code text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  b public.businesses; o public.orders; v_phone text; v_items integer; v_free boolean; v_charge integer;
  v_payer public.delivery_payer; v_bill integer; v_no integer; h bigint; x record; d record; v_discount integer := 0; v_code text := '';
begin
  select * into b from public.businesses where id = public._shop_id() for update;
  if b.shop_key_hash is null or p_key is null
     or encode(sha256(convert_to(p_key, 'UTF8')), 'hex') <> b.shop_key_hash then
    raise exception 'Online orders are closed right now. Please call us to order.';
  end if;

  select * into o from public.orders where id = p_id and business_id = b.id;
  if found then
    return jsonb_build_object('order_no', o.order_no, 'token', o.track_token, 'bill_total', o.bill_total, 'subs', '[]'::jsonb);
  end if;

  if length(trim(coalesce(p_name, ''))) not between 2 and 80 then raise exception 'Enter your name'; end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(v_phone) = 13 and left(v_phone, 3) = '977' then v_phone := substr(v_phone, 4); end if;
  if v_phone !~ '^9[678][0-9]{8}$' then raise exception 'Enter a 10-digit mobile number, like 98XXXXXXXX'; end if;
  if length(trim(coalesce(p_branch, ''))) = 0 or length(trim(coalesce(p_area, ''))) = 0 then
    raise exception 'Choose your area from the list'; end if;
  if length(trim(coalesce(p_address, ''))) not between 3 and 200 then raise exception 'Enter your house, street or a landmark'; end if;
  if length(coalesce(p_note, '')) > 300 then raise exception 'Keep the note short'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Your cart is empty'; end if;

  if (select count(*) from public.orders where business_id = b.id and source = 'website' and phone = v_phone
        and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You placed several orders just now. Please call us if you need another.';
  end if;

  create temporary table _lines on commit drop as
    select i.product_id, i.colour_id, sum(i.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as i(product_id uuid, colour_id uuid, quantity integer)
    group by i.product_id, i.colour_id;
  if exists (select 1 from _lines where quantity is null or quantity not between 1 and 50) then
    raise exception 'Choose between 1 and 50 pairs of each colour'; end if;
  perform 1 from public.product_colours c join _lines l on l.colour_id = c.id order by c.id for update of c;
  for x in
    select l.quantity, p.id as pid, p.name, p.on_website, p.price_per_piece, c.id as cid, c.name as colour, c.stock
    from _lines l
    left join public.products p on p.id = l.product_id and p.business_id = b.id
    left join public.product_colours c on c.id = l.colour_id and c.product_id = p.id
  loop
    if x.pid is null or x.cid is null or not x.on_website or x.price_per_piece <= 0 then
      raise exception 'Something in your cart is no longer for sale. Please check your cart.'; end if;
    if x.stock < x.quantity then
      raise exception '%', case when x.stock = 0 then format('%s in %s just sold out. Please remove it from your cart.', x.name, x.colour)
        else format('Only %s %s left in %s. Please lower the number in your cart.', x.stock, case when x.stock = 1 then 'pair' else 'pairs' end, x.colour) end;
    end if;
  end loop;

  select sum(p.price_per_piece * l.quantity) into v_items from _lines l join public.products p on p.id = l.product_id;

  -- A discount code takes its share off the socks; one code per order, and its use is counted
  if length(trim(coalesce(p_code, ''))) > 0 then
    select * into d from public._code_discount(b.id, p_code, v_items);
    if d.code_id is null then raise exception '%', d.message || '. Remove it to continue.'; end if;
    update public.discount_codes set uses = uses + 1 where id = d.code_id;
    v_discount := d.discount; v_code := upper(trim(p_code));
  end if;

  -- Free inside the Valley when what they pay for socks (after the code) reaches the shop's amount
  v_free := coalesce(p_valley, false) and v_items - v_discount >= b.free_delivery_min;
  v_charge := coalesce(p_rate, 0);
  if v_charge not between 0 and 2000 or (not v_free and v_charge < 1) then
    raise exception 'Could not work out the delivery charge. Please choose your area again.'; end if;
  v_payer := case when v_free then 'me' else 'customer' end;
  v_bill := v_items - v_discount + case when v_payer = 'customer' then v_charge else 0 end;

  update public.businesses set next_order_no = next_order_no + 1 where id = b.id returning next_order_no - 1 into v_no;
  insert into public.orders (id, business_id, order_no, customer_name, phone, address, delivery_charge, delivery_payer,
    payment_type, packaging_cost, notes, items_total, discount, bill_total, pnd_branch, pnd_area, source, discount_code)
  values (p_id, b.id, v_no, regexp_replace(trim(p_name), '\s+', ' ', 'g'), v_phone, trim(p_address), v_charge, v_payer,
    'cod', 0, trim(coalesce(p_note, '')), v_items, v_discount, v_bill, trim(p_branch), trim(p_area), 'website', v_code)
  returning * into o;

  insert into public.order_items (business_id, order_id, product_id, product_name, cost_per_piece, price_per_piece, quantity, colour_name, colour_id)
  select b.id, p_id, p.id, p.name || ' · ' || c.name, p.cost_per_piece, p.price_per_piece, l.quantity, c.name, c.id
  from _lines l join public.products p on p.id = l.product_id join public.product_colours c on c.id = l.colour_id;

  update public.product_colours c set stock = c.stock - l.quantity from _lines l where c.id = l.colour_id;

  insert into public.order_state_history (business_id, order_id, from_state, to_state)
    values (b.id, p_id, null, 'processing') returning id into h;
  perform public._post(b.id, 'pd_pending', 'cod_pending', v_bill, public.np_today(), p_id, h);

  return jsonb_build_object(
    'order_no', o.order_no, 'token', o.track_token, 'items_total', v_items, 'discount', v_discount, 'delivery_charge', v_charge,
    'delivery_free', v_free, 'bill_total', v_bill,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth))
                      from public.push_subscriptions where business_id = b.id), '[]'::jsonb));
end $$;
revoke all on function public.place_web_order(text, uuid, text, text, text, text, text, text, jsonb, integer, boolean, text) from public;
grant execute on function public.place_web_order(text, uuid, text, text, text, text, text, text, jsonb, integer, boolean, text) to anon, authenticated;

-- ---------------------------------------------------------------- reviews
-- A customer can review once, after their order is delivered. Nothing shows until the owner approves it.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  product_ids uuid[] not null default '{}',
  first_name text not null default '',
  area text not null default '',
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (length(body) <= 600),
  photo text check (photo is null or length(photo) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at timestamptz not null default now()
);
create index reviews_business on public.reviews (business_id, status, created_at desc);
alter table public.reviews enable row level security;
revoke all on public.reviews from anon, authenticated;
grant select, delete on public.reviews to authenticated;
grant update (status) on public.reviews to authenticated;
create policy "own reviews: read" on public.reviews for select to authenticated using (business_id = (select public.current_business_id()));
create policy "own reviews: decide" on public.reviews for update to authenticated
  using (business_id = (select public.current_business_id())) with check (business_id = (select public.current_business_id()));
create policy "own reviews: remove" on public.reviews for delete to authenticated using (business_id = (select public.current_business_id()));

-- May this tracking link leave a review (delivered, none yet)?
create function public._can_review(p_token uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.track_token = p_token
    and o.state in ('delivered', 'completed', 'settled') and not exists (select 1 from public.reviews r where r.order_id = o.id))
$$;
revoke all on function public._can_review(uuid) from public;
grant execute on function public._can_review(uuid) to anon, authenticated;

create function public.submit_review(p_token uuid, p_rating integer, p_body text, p_photo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not public._can_review(p_token) then raise exception 'This order can''t be reviewed'; end if;
  if p_rating not between 1 and 5 then raise exception 'Choose 1 to 5 stars'; end if;
  if length(coalesce(p_body, '')) > 600 then raise exception 'Keep it under 600 letters'; end if;
  if p_photo is not null and p_photo !~ ('^reviews/' || p_token::text || '/[0-9a-f-]{36}\.(webp|jpg|png)$') then
    raise exception 'That photo didn''t upload. Please try again'; end if;
  select * into o from public.orders where track_token = p_token;
  insert into public.reviews (business_id, order_id, product_ids, first_name, area, rating, body, photo)
  values (o.business_id, o.id,
    coalesce((select array_agg(distinct i.product_id) from public.order_items i where i.order_id = o.id), '{}'),
    split_part(regexp_replace(trim(o.customer_name), '\s+', ' ', 'g'), ' ', 1), initcap(lower(o.pnd_area)),
    p_rating, trim(coalesce(p_body, '')), p_photo);
end $$;
revoke all on function public.submit_review(uuid, integer, text, text) from public;
grant execute on function public.submit_review(uuid, integer, text, text) to anon, authenticated;

-- ---------------------------------------------------------------- what visitors see, and the tracking page
create or replace function public.shop_catalog(p_preview boolean default false) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with b as (select * from public.businesses where id = public._shop_id()),
  v as (select b.id, p_preview and b.owner_user_id = auth.uid() as preview from b)
  select jsonb_build_object(
    'preview', v.preview,
    'shop', jsonb_build_object('name', b.name, 'phone', b.phone, 'address', b.address, 'free_delivery_min', b.free_delivery_min,
      'snow_on', b.snow_on, 'messenger_url', b.messenger_url),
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
                from (select * from public.reviews where business_id = b.id and status = 'approved' order by created_at desc limit 40) r)
  )
  from b join v on v.id = b.id
$$;

create or replace function public.track_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'shop', b.name,
    'customer', split_part(regexp_replace(trim(o.customer_name), '\s+', ' ', 'g'), ' ', 1),
    'order_no', o.order_no,
    'state', o.state,
    'created_at', o.created_at,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object('name', i.product_name, 'quantity', i.quantity) order by i.created_at), '[]'::jsonb)
      from public.order_items i where i.order_id = o.id
    ),
    'history', (
      select coalesce(jsonb_agg(jsonb_build_object('state', h.to_state, 'at', h.changed_at) order by h.id), '[]'::jsonb)
      from public.order_state_history h where h.order_id = o.id and h.undone_at is null
    ),
    'can_review', public._can_review(p_token),
    'reviewed', exists (select 1 from public.reviews r where r.order_id = o.id)
  )
  from public.orders o join public.businesses b on b.id = o.business_id
  where o.track_token = p_token
$$;

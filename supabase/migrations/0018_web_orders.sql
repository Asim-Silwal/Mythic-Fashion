-- Orders from the website: placed only through the app's own server, priced and stock-checked here,
-- straight into Orders as Processing, cash on delivery.

-- The server proves it is the shop's own server with a key only it knows. Only the key's hash is stored.
alter table public.businesses add column shop_key_hash text check (shop_key_hash ~ '^[0-9a-f]{64}$');

-- The shop the website sells for: the one marked public, else the first. Ties broken by id, so it never changes.
create function public._shop_id() returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.businesses order by store_public desc, created_at, id limit 1
$$;
revoke all on function public._shop_id() from public, anon, authenticated;

alter table public.orders add column source text not null default 'app' check (source in ('app', 'website'));

alter table public.order_items
  add column colour_name text not null default '',
  add column colour_id uuid references public.product_colours(id) on delete set null;

create function public.place_web_order(p_key text, p_id uuid, p_name text, p_phone text, p_branch text, p_area text,
  p_address text, p_note text, p_items jsonb, p_rate integer, p_valley boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  b public.businesses; o public.orders; v_phone text; v_items integer; v_free boolean; v_charge integer;
  v_payer public.delivery_payer; v_bill integer; v_no integer; h bigint; x record;
begin
  select * into b from public.businesses where id = public._shop_id() for update;
  if b.shop_key_hash is null or p_key is null
     or encode(sha256(convert_to(p_key, 'UTF8')), 'hex') <> b.shop_key_hash then
    raise exception 'Online orders are closed right now. Please call us to order.';
  end if;

  -- The same order sent twice (a double tap or a retry) gives back the first one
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

  -- A few orders an hour per number at most, so nobody can flood the shop
  if (select count(*) from public.orders where business_id = b.id and source = 'website' and phone = v_phone
        and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You placed several orders just now. Please call us if you need another.';
  end if;

  -- Lock every colour being bought, then check each one is still on sale with enough stock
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

  -- Free inside the Valley from the shop's amount; otherwise the customer pays Pick & Drop's rate
  v_free := coalesce(p_valley, false) and v_items >= b.free_delivery_min;
  v_charge := coalesce(p_rate, 0);
  if v_charge not between 0 and 2000 or (not v_free and v_charge < 1) then
    raise exception 'Could not work out the delivery charge. Please choose your area again.'; end if;
  v_payer := case when v_free then 'me' else 'customer' end;
  v_bill := v_items + case when v_payer = 'customer' then v_charge else 0 end;

  update public.businesses set next_order_no = next_order_no + 1 where id = b.id returning next_order_no - 1 into v_no;
  insert into public.orders (id, business_id, order_no, customer_name, phone, address, delivery_charge, delivery_payer,
    payment_type, packaging_cost, notes, items_total, discount, bill_total, pnd_branch, pnd_area, source)
  values (p_id, b.id, v_no, regexp_replace(trim(p_name), '\s+', ' ', 'g'), v_phone, trim(p_address), v_charge, v_payer,
    'cod', 0, trim(coalesce(p_note, '')), v_items, 0, v_bill, trim(p_branch), trim(p_area), 'website')
  returning * into o;

  insert into public.order_items (business_id, order_id, product_id, product_name, cost_per_piece, price_per_piece, quantity, colour_name, colour_id)
  select b.id, p_id, p.id, p.name || ' · ' || c.name, p.cost_per_piece, p.price_per_piece, l.quantity, c.name, c.id
  from _lines l join public.products p on p.id = l.product_id join public.product_colours c on c.id = l.colour_id;

  update public.product_colours c set stock = c.stock - l.quantity from _lines l where c.id = l.colour_id;

  insert into public.order_state_history (business_id, order_id, from_state, to_state)
    values (b.id, p_id, null, 'processing') returning id into h;
  perform public._post(b.id, 'pd_pending', 'cod_pending', v_bill, public.np_today(), p_id, h);

  return jsonb_build_object(
    'order_no', o.order_no, 'token', o.track_token, 'items_total', v_items, 'delivery_charge', v_charge,
    'delivery_free', v_free, 'bill_total', v_bill,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth))
                      from public.push_subscriptions where business_id = b.id), '[]'::jsonb));
end $$;
revoke all on function public.place_web_order(text, uuid, text, text, text, text, text, text, jsonb, integer, boolean) from public;
grant execute on function public.place_web_order(text, uuid, text, text, text, text, text, text, jsonb, integer, boolean) to anon, authenticated;

-- A cancelled or returned website order puts its pairs back in stock; undoing that takes them out again.
create function public._web_order_stock() returns trigger language plpgsql set search_path = '' as $$
declare was_out boolean := old.state in ('cancelled', 'returned'); now_out boolean := new.state in ('cancelled', 'returned');
begin
  if new.source <> 'website' or was_out = now_out then return new; end if;
  update public.product_colours c
     set stock = greatest(0, c.stock + case when now_out then i.quantity else -i.quantity end)
    from public.order_items i where i.order_id = new.id and i.colour_id = c.id;
  return new;
end $$;
create trigger web_order_stock after update of state on public.orders for each row execute function public._web_order_stock();

-- The catalogue picks the same shop the same way
create or replace function public.shop_catalog(p_preview boolean default false) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with b as (select * from public.businesses where id = public._shop_id()),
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

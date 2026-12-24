-- Orders typed into the app can name a colour for every pair, as website orders already do.
-- The pairs come out of that colour's stock, and go back when the order is cancelled, returned or deleted.
-- No table changes: order_items has had colour_id and colour_name since 0018. Older orders stay as they are.
-- Safe to run before the new app is live: create_order keeps its name, its inputs and its results.

create function public.create_order_by_colour(p_id uuid, p_customer_name text, p_phone text, p_address text,
  p_delivery_charge integer, p_delivery_payer public.delivery_payer, p_payment_type public.payment_type,
  p_packaging_cost integer, p_notes text, p_items jsonb, p_discount integer default 0)
returns uuid language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); v_no integer; v_items integer; v_bill integer; h bigint; x record;
  v_discount integer := coalesce(p_discount, 0);
begin
  -- Same id again means a double tap: return the order that already exists.
  if exists (select 1 from public.orders where id = p_id and business_id = b) then return p_id; end if;
  if jsonb_array_length(coalesce(p_items, '[]')) = 0 then raise exception 'Add at least one product'; end if;
  if exists (select 1 from jsonb_to_recordset(p_items) as i(quantity integer) where i.quantity is null or i.quantity < 1) then
    raise exception 'Choose at least 1 pair of each colour'; end if;

  -- One line per product and colour
  create temporary table _order_lines on commit drop as
    select i.product_id, i.colour_id, sum(i.quantity)::integer as quantity, min(i.n) as n
    from rows from (jsonb_to_recordset(p_items) as (product_id uuid, colour_id uuid, quantity integer)) with ordinality as i(product_id, colour_id, quantity, n)
    group by i.product_id, i.colour_id;

  -- Hold the colours, so a website order cannot take the same pairs at the same moment
  perform 1 from public.product_colours c join _order_lines l on l.colour_id = c.id order by c.id for update of c;
  for x in
    select l.quantity, l.colour_id, p.id as pid, p.name, c.id as cid, c.name as colour, c.stock
    from _order_lines l
    left join public.products p on p.id = l.product_id and p.business_id = b and p.active
    left join public.product_colours c on c.id = l.colour_id and c.product_id = p.id
    order by l.n
  loop
    if x.pid is null then raise exception 'A product in this order is no longer available'; end if;
    if x.colour_id is not null and x.cid is null then raise exception 'A colour of % is no longer available', x.name; end if;
    if x.stock < x.quantity then
      raise exception '%', case when x.stock = 0 then format('%s in %s is out of stock', x.name, x.colour)
        else format('Only %s %s of %s left in %s', x.stock, case when x.stock = 1 then 'pair' else 'pairs' end, x.name, x.colour) end;
    end if;
  end loop;

  select sum(p.price_per_piece * l.quantity) into v_items from _order_lines l join public.products p on p.id = l.product_id;
  if v_discount < 0 or v_discount > v_items then
    raise exception 'Discount must be between 0 and the price of the items'; end if;

  v_bill := v_items - v_discount + case when p_delivery_payer = 'customer' then p_delivery_charge else 0 end;
  update public.businesses set next_order_no = next_order_no + 1 where id = b
    returning next_order_no - 1 into v_no;

  insert into public.orders (id, business_id, order_no, customer_name, phone, address, delivery_charge,
    delivery_payer, payment_type, packaging_cost, notes, items_total, discount, bill_total)
  values (p_id, b, v_no, trim(p_customer_name), trim(p_phone), trim(p_address), p_delivery_charge,
    p_delivery_payer, p_payment_type, p_packaging_cost, trim(p_notes), v_items, v_discount, v_bill);

  insert into public.order_items (business_id, order_id, product_id, product_name, cost_per_piece, price_per_piece, quantity, colour_name, colour_id)
  select b, p_id, p.id, p.name || coalesce(' · ' || c.name, ''), p.cost_per_piece, p.price_per_piece, l.quantity, coalesce(c.name, ''), c.id
  from _order_lines l join public.products p on p.id = l.product_id left join public.product_colours c on c.id = l.colour_id
  order by l.n;

  update public.product_colours c set stock = c.stock - l.quantity from _order_lines l where c.id = l.colour_id;
  drop table _order_lines;

  insert into public.order_state_history (business_id, order_id, from_state, to_state)
    values (b, p_id, null, 'processing') returning id into h;

  if p_payment_type = 'prepaid' then
    perform public._post(b, 'my_bank', 'prepaid_received', v_bill, public.np_today(), p_id, h);
  else
    perform public._post(b, 'pd_pending', 'cod_pending', v_bill, public.np_today(), p_id, h);
  end if;
  return p_id;
end $$;

-- The old name does the same work, so an app version that is still open keeps saving orders
create or replace function public.create_order(p_id uuid, p_customer_name text, p_phone text, p_address text,
  p_delivery_charge integer, p_delivery_payer public.delivery_payer, p_payment_type public.payment_type,
  p_packaging_cost integer, p_notes text, p_items jsonb, p_discount integer default 0)
returns uuid language sql security definer set search_path = '' as $$
  select public.create_order_by_colour(p_id, p_customer_name, p_phone, p_address, p_delivery_charge, p_delivery_payer,
    p_payment_type, p_packaging_cost, p_notes, p_items, p_discount)
$$;

revoke execute on function public.create_order_by_colour(uuid, text, text, text, integer, public.delivery_payer, public.payment_type, integer, text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.create_order_by_colour(uuid, text, text, text, integer, public.delivery_payer, public.payment_type, integer, text, jsonb, integer) to authenticated;

-- Cancelled or returned: the pairs go back in stock; undoing that takes them out again.
-- Now for every order whose items name a colour, not only website ones (older typed-in orders name none).
create or replace function public._web_order_stock() returns trigger language plpgsql set search_path = '' as $$
declare was_out boolean := old.state in ('cancelled', 'returned'); now_out boolean := new.state in ('cancelled', 'returned');
begin
  if was_out = now_out then return new; end if;
  update public.product_colours c
     set stock = greatest(0, c.stock + case when now_out then i.quantity else -i.quantity end)
    from public.order_items i where i.order_id = new.id and i.colour_id = c.id;
  return new;
end $$;

-- Deleted "as if it never happened": pairs that are still out go back too
create function public._deleted_order_stock() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.state not in ('cancelled', 'returned') then
    update public.product_colours c set stock = c.stock + i.quantity
      from public.order_items i where i.order_id = old.id and i.colour_id = c.id;
  end if;
  return old;
end $$;
create trigger deleted_order_stock before delete on public.orders for each row execute function public._deleted_order_stock();

-- The customer's tracking page can group the colours of one product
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
      select coalesce(jsonb_agg(jsonb_build_object('name', i.product_name, 'quantity', i.quantity)
        || case when i.colour_name <> '' then jsonb_build_object('product_id', i.product_id, 'colour', i.colour_name) else '{}' end order by i.created_at), '[]'::jsonb)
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

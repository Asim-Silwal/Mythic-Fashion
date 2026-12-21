-- Products are sold by the piece (no packs), and an order can have a discount.
-- Bill = items - discount + delivery charge (when the customer pays delivery).

-- ---------------------------------------------------------------- products and order lines
-- Existing products keep their name and cost; the pack price becomes a price per piece.
update public.products set price_per_pack = round(price_per_pack::numeric / pack_size)::integer where pack_size > 1;
alter table public.products rename column price_per_pack to price_per_piece;
alter table public.order_items rename column price_per_pack to price_per_piece;

drop view public.order_summary;
drop view public.product_sales;
alter table public.products drop column pack_size;
alter table public.order_items drop column pack_size;

alter table public.orders add column discount integer not null default 0 check (discount >= 0);
alter table public.orders add constraint discount_within_items check (discount <= items_total);

-- Column rights follow the renamed column and leave with the dropped one; this restates them.
grant insert (name, cost_per_piece, price_per_piece, active),
      update (name, cost_per_piece, price_per_piece, active) on public.products to authenticated;

-- New logins get a shop only; you add your own products.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.businesses (owner_user_id) values (new.id);
  return new;
end $$;

-- ---------------------------------------------------------------- create_order with a discount
drop function public.create_order(uuid, text, text, text, integer, public.delivery_payer, public.payment_type, integer, text, jsonb);
create function public.create_order(p_id uuid, p_customer_name text, p_phone text, p_address text,
  p_delivery_charge integer, p_delivery_payer public.delivery_payer, p_payment_type public.payment_type,
  p_packaging_cost integer, p_notes text, p_items jsonb, p_discount integer default 0)
returns uuid language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); v_no integer; v_items integer; v_bill integer; v_count integer; h bigint;
  v_discount integer := coalesce(p_discount, 0);
begin
  -- Same id again means a double tap: return the order that already exists.
  if exists (select 1 from public.orders where id = p_id and business_id = b) then return p_id; end if;
  if jsonb_array_length(coalesce(p_items, '[]')) = 0 then raise exception 'Add at least one product'; end if;

  select count(*), sum(p.price_per_piece * i.quantity) into v_count, v_items
  from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer)
  join public.products p on p.id = i.product_id and p.business_id = b and p.active and i.quantity > 0;
  if v_count <> jsonb_array_length(p_items) then
    raise exception 'A product in this order is no longer available'; end if;
  if v_discount < 0 or v_discount > v_items then
    raise exception 'Discount must be between 0 and the price of the items'; end if;

  v_bill := v_items - v_discount + case when p_delivery_payer = 'customer' then p_delivery_charge else 0 end;
  update public.businesses set next_order_no = next_order_no + 1 where id = b
    returning next_order_no - 1 into v_no;

  insert into public.orders (id, business_id, order_no, customer_name, phone, address, delivery_charge,
    delivery_payer, payment_type, packaging_cost, notes, items_total, discount, bill_total)
  values (p_id, b, v_no, trim(p_customer_name), trim(p_phone), trim(p_address), p_delivery_charge,
    p_delivery_payer, p_payment_type, p_packaging_cost, trim(p_notes), v_items, v_discount, v_bill);

  insert into public.order_items (business_id, order_id, product_id, product_name, cost_per_piece, price_per_piece, quantity)
  select b, p_id, p.id, p.name, p.cost_per_piece, p.price_per_piece, i.quantity
  from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer)
  join public.products p on p.id = i.product_id;

  insert into public.order_state_history (business_id, order_id, from_state, to_state)
    values (b, p_id, null, 'processing') returning id into h;

  if p_payment_type = 'prepaid' then
    perform public._post(b, 'my_bank', 'prepaid_received', v_bill, public.np_today(), p_id, h);
  else
    perform public._post(b, 'pd_pending', 'cod_pending', v_bill, public.np_today(), p_id, h);
  end if;
  return p_id;
end $$;

-- ---------------------------------------------------------------- read views
-- One row per order with its costs. Revenue is items minus discount; delivery the customer paid is not revenue.
create view public.order_summary with (security_invoker = true) as
  select o.*, i.items, i.pieces, c.covered,
    case when o.payment_type = 'cod' then o.bill_total - o.delivery_charge - c.covered else 0 end as remaining,
    c.fee_share,
    f.sold, f.revenue, f.product_cost, f.delivery_cost, f.packaging, f.profit_date,
    f.revenue - f.product_cost - f.delivery_cost - f.packaging - c.fee_share as profit
  from public.orders o
  cross join lateral (
    select jsonb_agg(jsonb_build_object('name', product_name, 'price', price_per_piece, 'quantity', quantity)
             order by created_at, product_name) as items,
           sum(quantity)::integer as pieces, sum(quantity * cost_per_piece)::integer as cost
    from public.order_items where order_id = o.id) i
  cross join lateral (
    select coalesce(sum(wo.amount_covered), 0)::integer as covered, coalesce(sum(wo.fee_share), 0)::integer as fee_share
    from public.withdrawal_orders wo join public.withdrawals w on w.id = wo.withdrawal_id
    where wo.order_id = o.id and w.voided_at is null) c
  cross join lateral (
    select o.state in ('delivered','completed','settled') as sold,
      case when o.state in ('cancelled','returned')
        then case when o.payment_type = 'prepaid' then o.bill_total - o.refund_amount else 0 end
        else o.items_total - o.discount end as revenue,
      case when o.state in ('cancelled','returned') then 0 else i.cost end as product_cost,
      case when o.state = 'cancelled' then 0
           when o.state = 'returned' or o.delivery_payer = 'me' then o.delivery_charge else 0 end as delivery_cost,
      case when o.state = 'cancelled' then 0 else o.packaging_cost end as packaging,
      (coalesce(o.closed_at, o.delivered_at) at time zone 'Asia/Kathmandu')::date as profit_date) f;

create view public.product_sales with (security_invoker = true) as
  select p.*, coalesce(sum(i.quantity) filter (where o.state in ('delivered','completed','settled')), 0)::integer as pieces_sold
  from public.products p
  left join public.order_items i on i.product_id = p.id
  left join public.orders o on o.id = i.order_id
  group by p.id;

revoke all on public.order_summary, public.product_sales from anon, authenticated;
grant select on public.order_summary, public.product_sales to authenticated;

-- ---------------------------------------------------------------- profit and loss (pieces instead of packs)
drop function public.dashboard(date, date, date, date, date);
drop function public.period_totals(date, date);
drop function public.daily_results(date, date);

create function public.daily_results(p_from date, p_to date)
returns table (day date, revenue integer, product_cost integer, delivery_cost integer, packaging integer,
  fees integer, ads integer, other integer, net_profit integer, delivered integer, returned integer, pieces integer)
language sql stable security invoker set search_path = '' as $$
  with o as (select profit_date d, sum(revenue) revenue, sum(product_cost) product_cost, sum(delivery_cost) delivery_cost,
      sum(packaging) packaging, count(*) filter (where sold) delivered, count(*) filter (where state = 'returned') returned,
      sum(pieces) filter (where sold) pieces
    from public.order_summary where profit_date between p_from and p_to group by 1),
  e as (select spent_on d, sum(amount) filter (where category = 'ads') ads, sum(amount) filter (where category = 'delivery') delivery,
      sum(amount) filter (where category = 'withdrawal_fee') fees, sum(amount) filter (where category = 'other') other
    from public.expenses where voided_at is null and spent_on between p_from and p_to group by 1),
  w as (select withdrawn_on d, sum(fee) fees from public.withdrawals
    where voided_at is null and withdrawn_on between p_from and p_to group by 1),
  t as (select g::date d, coalesce(o.revenue, 0) revenue, coalesce(o.product_cost, 0) product_cost,
      coalesce(o.delivery_cost, 0) + coalesce(e.delivery, 0) delivery_cost, coalesce(o.packaging, 0) packaging,
      coalesce(w.fees, 0) + coalesce(e.fees, 0) fees, coalesce(e.ads, 0) ads, coalesce(e.other, 0) other,
      coalesce(o.delivered, 0) delivered, coalesce(o.returned, 0) returned, coalesce(o.pieces, 0) pieces
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g
    left join o on o.d = g::date left join e on e.d = g::date left join w on w.d = g::date)
  select d, revenue::integer, product_cost::integer, delivery_cost::integer, packaging::integer, fees::integer, ads::integer,
    other::integer, (revenue - product_cost - delivery_cost - packaging - fees - ads - other)::integer,
    delivered::integer, returned::integer, pieces::integer
  from t order by d
$$;

create function public.period_totals(p_from date, p_to date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('revenue', coalesce(sum(revenue), 0), 'product_cost', coalesce(sum(product_cost), 0),
    'delivery_cost', coalesce(sum(delivery_cost), 0), 'packaging', coalesce(sum(packaging), 0), 'fees', coalesce(sum(fees), 0),
    'ads', coalesce(sum(ads), 0), 'other', coalesce(sum(other), 0), 'net_profit', coalesce(sum(net_profit), 0),
    'delivered', coalesce(sum(delivered), 0), 'returned', coalesce(sum(returned), 0), 'pieces', coalesce(sum(pieces), 0))
  from public.daily_results(p_from, p_to)
$$;

create function public.dashboard(p_from date, p_to date, p_prev_from date, p_prev_to date, p_chart_from date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'now', public.period_totals(p_from, p_to),
    'prev', public.period_totals(p_prev_from, p_prev_to),
    'daily', (select coalesce(jsonb_agg(to_jsonb(d) order by d.day), '[]') from public.daily_results(p_chart_from, p_to) d),
    'usd_cents', (select coalesce(sum(usd_cents), 0) from public.expenses
      where voided_at is null and spent_on between p_from and p_to),
    'products', (select coalesce(jsonb_agg(to_jsonb(x) order by x.pieces desc, x.name), '[]') from (
      select p.name, coalesce(sum(i.quantity) filter (where o.id is not null), 0) pieces,
        coalesce(sum(i.quantity * i.price_per_piece) filter (where o.id is not null), 0) revenue,
        coalesce(sum(i.quantity * (i.price_per_piece - i.cost_per_piece)) filter (where o.id is not null), 0) margin
      from public.products p left join public.order_items i on i.product_id = p.id
      left join public.order_summary o on o.id = i.order_id and o.sold and o.profit_date between p_from and p_to
      group by p.id, p.name, p.active
      having p.active or coalesce(sum(i.quantity) filter (where o.id is not null), 0) > 0) x))
$$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('create_order','daily_results','period_totals','dashboard') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- Mythic Essentials: schema, security and money functions.
-- Money is whole rupees. Balances are always sum(ledger_entries.amount).

create type public.order_state as enum ('processing','packed','delivery_processed','picked_up',
  'delivered','completed','settled','cancelled','returned');
create type public.payment_type as enum ('prepaid','cod');
create type public.delivery_payer as enum ('customer','me');
create type public.ledger_account as enum ('my_bank','pd_pending','pd_available');
create type public.ledger_kind as enum ('opening_balance','prepaid_received','cod_pending','cod_released',
  'delivery_charge','return_delivery','withdrawal','withdrawal_fee','expense','refund','adjustment','reversal');
create type public.expense_category as enum ('ads','packaging','delivery','withdrawal_fee','stock_purchase','other');

-- Today's date in Nepal
create function public.np_today() returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kathmandu')::date $$;

-- ---------------------------------------------------------------- tables
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'Mythic Essentials' check (length(trim(name)) > 0),
  phone text not null default '',
  address text not null default '',
  next_order_no integer not null default 1,
  created_at timestamptz not null default now()
);

create function public.current_business_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select id from public.businesses where owner_user_id = auth.uid() $$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.current_business_id() references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  pack_size integer not null check (pack_size > 0),
  cost_per_piece integer not null check (cost_per_piece >= 0),
  price_per_pack integer not null check (price_per_pack >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_no integer not null,
  customer_name text not null check (length(trim(customer_name)) > 0),
  phone text not null default '',
  address text not null default '',
  delivery_charge integer not null default 0 check (delivery_charge >= 0),
  delivery_payer public.delivery_payer not null,
  payment_type public.payment_type not null,
  packaging_cost integer not null default 50 check (packaging_cost >= 0),
  notes text not null default '',
  state public.order_state not null default 'processing',
  items_total integer not null check (items_total >= 0),
  bill_total integer not null check (bill_total >= 0),
  refund_amount integer not null default 0 check (refund_amount >= 0),
  delivered_at timestamptz,
  closed_at timestamptz, -- when cancelled or returned
  created_at timestamptz not null default now(),
  unique (business_id, order_no)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  -- copied at sale time, so later price changes never alter old bills
  product_name text not null,
  pack_size integer not null,
  cost_per_piece integer not null,
  price_per_pack integer not null,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);

create table public.order_state_history (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  from_state public.order_state,
  to_state public.order_state not null,
  changed_at timestamptz not null default now(),
  undone_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.withdrawals (
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  withdrawn_on date not null default public.np_today(),
  amount integer not null check (amount > 0),
  fee integer not null check (fee >= 0),
  net_received integer generated always as (amount - fee) stored,
  note text not null default '',
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  check (fee <= amount)
);

create table public.withdrawal_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  withdrawal_id uuid not null references public.withdrawals(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  amount_covered integer not null,
  fee_share integer not null default 0,
  created_at timestamptz not null default now(),
  unique (withdrawal_id, order_id)
);

create table public.expenses (
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  spent_on date not null default public.np_today(),
  category public.expense_category not null,
  amount integer not null check (amount > 0),
  note text not null default '',
  -- Ad top-ups: dollars loaded, the rate that day, and any bank charge or tax in rupees
  platform text not null default '',
  usd_cents integer check (usd_cents > 0),
  exchange_rate numeric(8,2) check (exchange_rate > 0),
  extra_charge integer not null default 0 check (extra_charge >= 0),
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  check ((usd_cents is null) = (exchange_rate is null))
);

create table public.ledger_entries (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  account public.ledger_account not null,
  kind public.ledger_kind not null,
  amount integer not null check (amount <> 0),
  entry_date date not null default public.np_today(),
  order_id uuid references public.orders(id) on delete cascade,
  history_id bigint references public.order_state_history(id) on delete cascade,
  withdrawal_id uuid references public.withdrawals(id) on delete cascade,
  expense_id uuid references public.expenses(id) on delete cascade,
  reverses_id bigint unique references public.ledger_entries(id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index on public.products (business_id);
create index on public.orders (business_id, state, order_no desc);
create index on public.order_items (order_id);
create index on public.order_items (business_id);
create index on public.order_items (product_id);
create index on public.order_state_history (order_id);
create index on public.order_state_history (business_id);
create index on public.withdrawals (business_id, withdrawn_on);
create index on public.withdrawal_orders (order_id);
create index on public.withdrawal_orders (business_id);
create index on public.expenses (business_id, spent_on);
create index on public.ledger_entries (business_id, account);
create index on public.ledger_entries (order_id);
create index on public.ledger_entries (history_id);
create index on public.ledger_entries (withdrawal_id);
create index on public.ledger_entries (expense_id);

-- ---------------------------------------------------------------- security
-- A signed-in user may read their own rows. Money tables only change through the functions below.
do $$ declare t text; begin
  foreach t in array array['products','orders','order_items','order_state_history','withdrawals',
                           'withdrawal_orders','expenses','ledger_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own rows: read" on public.%I for select to authenticated
                    using (business_id = (select public.current_business_id()))', t);
  end loop;
end $$;

alter table public.businesses enable row level security;
revoke all on public.businesses from anon, authenticated;
grant select, update (name, phone, address) on public.businesses to authenticated;
create policy "own shop: read" on public.businesses for select to authenticated
  using (owner_user_id = (select auth.uid()));
create policy "own shop: edit" on public.businesses for update to authenticated
  using (owner_user_id = (select auth.uid())) with check (owner_user_id = (select auth.uid()));

grant insert (name, pack_size, cost_per_piece, price_per_pack, active),
      update (name, pack_size, cost_per_piece, price_per_pack, active) on public.products to authenticated;
create policy "own products: add" on public.products for insert to authenticated
  with check (business_id = (select public.current_business_id()));
create policy "own products: edit" on public.products for update to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));

-- Contact details are the only part of an order that can be edited directly.
grant update (customer_name, phone, address, notes) on public.orders to authenticated;
create policy "own orders: edit contact" on public.orders for update to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));

-- ---------------------------------------------------------------- new login => shop + seed products
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b uuid;
begin
  insert into public.businesses (owner_user_id) values (new.id) returning id into b;
  insert into public.products (business_id, name, pack_size, cost_per_piece, price_per_pack) values
    (b, 'Women’s fuzzy low-cut socks', 6, 60, 699),
    (b, 'Men’s socks', 8, 70, 999);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- internal helpers
-- Locks the shop row so two taps can never move money at the same time.
create function public._lock_business() returns uuid
language plpgsql security definer set search_path = '' as $$
declare b uuid;
begin
  select id into b from public.businesses where owner_user_id = auth.uid() for update;
  if b is null then raise exception 'Please sign in again'; end if;
  return b;
end $$;

create function public._post(p_business uuid, p_account public.ledger_account, p_kind public.ledger_kind,
  p_amount integer, p_date date, p_order uuid default null, p_history bigint default null,
  p_withdrawal uuid default null, p_expense uuid default null, p_note text default '')
returns void language sql security definer set search_path = '' as $$
  insert into public.ledger_entries (business_id, account, kind, amount, entry_date, order_id, history_id,
    withdrawal_id, expense_id, note)
  select p_business, p_account, p_kind, p_amount, p_date, p_order, p_history, p_withdrawal, p_expense, p_note
  where p_amount <> 0;
$$;

create function public._balance(p_business uuid, p_account public.ledger_account) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(amount), 0)::integer from public.ledger_entries
  where business_id = p_business and account = p_account
$$;

create function public._move(p_order public.orders, p_to public.order_state) returns bigint
language plpgsql security definer set search_path = '' as $$
declare h bigint;
begin
  insert into public.order_state_history (business_id, order_id, from_state, to_state)
    values (p_order.business_id, p_order.id, p_order.state, p_to) returning id into h;
  update public.orders set state = p_to where id = p_order.id;
  return h;
end $$;

-- What a completed COD order still has waiting at Pick & Drop
create function public._remaining(p_order public.orders) returns integer
language sql stable security definer set search_path = '' as $$
  select p_order.bill_total - p_order.delivery_charge - coalesce((
    select sum(wo.amount_covered) from public.withdrawal_orders wo
    join public.withdrawals w on w.id = wo.withdrawal_id
    where wo.order_id = p_order.id and w.voided_at is null), 0)::integer
$$;

create function public._reverse(p_entry public.ledger_entries, p_note text) returns void
language sql security definer set search_path = '' as $$
  insert into public.ledger_entries (business_id, account, kind, amount, order_id, history_id,
    withdrawal_id, expense_id, reverses_id, note)
  values (p_entry.business_id, p_entry.account, 'reversal', -p_entry.amount, p_entry.order_id, p_entry.history_id,
    p_entry.withdrawal_id, p_entry.expense_id, p_entry.id, p_note)
$$;

-- ---------------------------------------------------------------- orders
create function public.create_order(p_id uuid, p_customer_name text, p_phone text, p_address text,
  p_delivery_charge integer, p_delivery_payer public.delivery_payer, p_payment_type public.payment_type,
  p_packaging_cost integer, p_notes text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); v_no integer; v_items integer; v_bill integer; v_count integer; h bigint;
begin
  -- Same id again means a double tap: return the order that already exists.
  if exists (select 1 from public.orders where id = p_id and business_id = b) then return p_id; end if;
  if jsonb_array_length(coalesce(p_items, '[]')) = 0 then raise exception 'Add at least one product'; end if;

  select count(*), sum(p.price_per_pack * i.quantity) into v_count, v_items
  from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer)
  join public.products p on p.id = i.product_id and p.business_id = b and p.active;
  if v_count <> jsonb_array_length(p_items) then
    raise exception 'A product in this order is no longer available'; end if;

  v_bill := v_items + case when p_delivery_payer = 'customer' then p_delivery_charge else 0 end;
  update public.businesses set next_order_no = next_order_no + 1 where id = b
    returning next_order_no - 1 into v_no;

  insert into public.orders (id, business_id, order_no, customer_name, phone, address, delivery_charge,
    delivery_payer, payment_type, packaging_cost, notes, items_total, bill_total)
  values (p_id, b, v_no, trim(p_customer_name), trim(p_phone), trim(p_address), p_delivery_charge,
    p_delivery_payer, p_payment_type, p_packaging_cost, trim(p_notes), v_items, v_bill);

  insert into public.order_items (business_id, order_id, product_id, product_name, pack_size,
    cost_per_piece, price_per_pack, quantity)
  select b, p_id, p.id, p.name, p.pack_size, p.cost_per_piece, p.price_per_pack, i.quantity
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

-- One-tap "Next". p_from is the state the screen showed, so a double tap cannot skip a step.
create function public.advance_order(p_order uuid, p_from public.order_state)
returns public.order_state language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders; h bigint; v_to public.order_state;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found then raise exception 'Order not found'; end if;
  if o.state <> p_from then return o.state; end if;

  v_to := case o.state
    when 'processing' then 'packed' when 'packed' then 'delivery_processed'
    when 'delivery_processed' then 'picked_up' when 'picked_up' then 'delivered'
    when 'delivered' then 'completed' end;
  if v_to is null then raise exception 'This order has no next step'; end if;

  h := public._move(o, v_to);
  if v_to = 'delivered' then
    update public.orders set delivered_at = now() where id = o.id returning * into o;
    if o.payment_type = 'prepaid' then
      perform public._post(b, 'pd_available', 'delivery_charge', -o.delivery_charge, public.np_today(), o.id, h);
      perform public._move(o, 'settled');
      return 'settled';
    end if;
  elsif v_to = 'completed' then
    perform public._post(b, 'pd_pending', 'cod_released', -o.bill_total, public.np_today(), o.id, h);
    perform public._post(b, 'pd_available', 'cod_released', o.bill_total, public.np_today(), o.id, h);
    perform public._post(b, 'pd_available', 'delivery_charge', -o.delivery_charge, public.np_today(), o.id, h);
  end if;
  return v_to;
end $$;

-- Cancel (before pickup) or return (after pickup). p_refund applies to prepaid orders only.
create function public.close_order(p_order uuid, p_to public.order_state, p_refund integer default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders; h bigint;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found then raise exception 'Order not found'; end if;
  if o.state = p_to then return; end if;
  if p_to = 'cancelled' then
    if o.state not in ('processing','packed','delivery_processed') then
      raise exception 'Only an order that has not been picked up can be cancelled'; end if;
  elsif p_to = 'returned' then
    if o.state <> 'picked_up' then raise exception 'Only a picked-up order can be returned'; end if;
  else raise exception 'Not allowed'; end if;

  h := public._move(o, p_to);
  if o.payment_type = 'prepaid' then
    if p_refund is null or p_refund < 0 or p_refund > o.bill_total then
      raise exception 'Refund must be between 0 and the amount paid'; end if;
    perform public._post(b, 'my_bank', 'refund', -p_refund, public.np_today(), o.id, h);
  else
    perform public._post(b, 'pd_pending', 'cod_pending', -o.bill_total, public.np_today(), o.id, h, null, null,
      case when p_to = 'returned' then 'COD not collected: returned' else 'COD removed: cancelled' end);
  end if;
  if p_to = 'returned' then
    perform public._post(b, 'pd_available', 'return_delivery', -o.delivery_charge, public.np_today(), o.id, h);
  end if;
  update public.orders set closed_at = now(),
    refund_amount = case when payment_type = 'prepaid' then p_refund else 0 end where id = o.id;
end $$;

create function public.undo_last_step(p_order uuid, p_from public.order_state)
returns public.order_state language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders; h public.order_state_history; e public.ledger_entries;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found then raise exception 'Order not found'; end if;
  if o.state <> p_from then return o.state; end if;
  if o.payment_type = 'cod' and o.state = 'settled' then
    raise exception 'This order is in a withdrawal. Undo the withdrawal first'; end if;
  if o.state = 'completed' and public._remaining(o) <> o.bill_total - o.delivery_charge then
    raise exception 'Part of this order was already withdrawn. Undo the withdrawal first'; end if;

  loop
    select * into h from public.order_state_history
      where order_id = o.id and undone_at is null order by id desc limit 1;
    if h.from_state is null then raise exception 'Nothing to undo'; end if;
    for e in select l.* from public.ledger_entries l where l.history_id = h.id and l.kind <> 'reversal' loop
      perform public._reverse(e, 'Undo: ' || replace(h.to_state::text, '_', ' '));
    end loop;
    update public.order_state_history set undone_at = now() where id = h.id;
    exit when h.to_state <> 'settled'; -- prepaid Delivered + Settled happen together, so undo both
  end loop;

  update public.orders set state = h.from_state,
    delivered_at = case when h.to_state = 'delivered' then null else delivered_at end,
    closed_at = null, refund_amount = 0 where id = o.id;
  return h.from_state;
end $$;

-- ---------------------------------------------------------------- withdrawals
-- Covers the chosen orders (oldest first), or the oldest completed orders if none are chosen.
-- Return and prepaid delivery charges already taken from the balance are netted off,
-- so they never block an order from settling.
create function public.create_withdrawal(p_id uuid, p_amount integer, p_fee integer, p_date date, p_note text, p_orders uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders; v_balance integer; v_total integer; v_selected integer;
  v_capacity integer; v_spill integer; v_take integer; v_left integer; v_n integer;
  v_chosen uuid[] := coalesce(p_orders, '{}'); v_date date := coalesce(p_date, public.np_today());
begin
  if exists (select 1 from public.withdrawals where id = p_id and business_id = b) then return p_id; end if;
  v_balance := public._balance(b, 'pd_available');
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount to withdraw'; end if;
  if p_amount > v_balance then raise exception 'Only Rs % is available to withdraw', v_balance; end if;
  if p_fee is null or p_fee < 0 or p_fee > p_amount then raise exception 'Check the fee'; end if;
  if (select count(*) from public.orders where id = any(v_chosen) and business_id = b and state = 'completed'
      and payment_type = 'cod') <> cardinality(v_chosen) then
    raise exception 'One of the chosen orders is not ready to withdraw'; end if;

  select coalesce(sum(public._remaining(x)), 0),
         coalesce(sum(public._remaining(x)) filter (where x.id = any(v_chosen)), 0)
    into v_total, v_selected
    from public.orders x where x.business_id = b and x.state = 'completed' and x.payment_type = 'cod';

  insert into public.withdrawals (id, business_id, withdrawn_on, amount, fee, note)
    values (p_id, b, v_date, p_amount, p_fee, trim(coalesce(p_note, '')));
  perform public._post(b, 'pd_available', 'withdrawal', -p_amount, v_date, null, null, p_id);
  perform public._post(b, 'my_bank', 'withdrawal', p_amount, v_date, null, null, p_id);
  perform public._post(b, 'my_bank', 'withdrawal_fee', -p_fee, v_date, null, null, p_id);

  v_capacity := p_amount + greatest(0, v_total - v_balance);
  v_spill := case when cardinality(v_chosen) = 0 then v_capacity else greatest(0, p_amount - v_selected) end;

  for o in select * from public.orders where business_id = b and state = 'completed' and payment_type = 'cod'
           order by (id = any(v_chosen)) desc, delivered_at, order_no loop
    v_left := public._remaining(o);
    if o.id = any(v_chosen) then
      v_take := least(v_left, v_capacity); v_capacity := v_capacity - v_take;
    else
      v_take := least(v_left, v_spill); v_spill := v_spill - v_take;
    end if;
    continue when v_take = 0 and v_left > 0;
    insert into public.withdrawal_orders (business_id, withdrawal_id, order_id, amount_covered)
      values (b, p_id, o.id, v_take);
    if v_take = v_left then perform public._move(o, 'settled'); end if;
  end loop;

  -- Split the fee evenly in whole rupees; leftover rupees go to the first orders.
  select count(*) into v_n from public.withdrawal_orders where withdrawal_id = p_id;
  if v_n > 0 then
    update public.withdrawal_orders wo
      set fee_share = p_fee / v_n + case when r.rn <= p_fee % v_n then 1 else 0 end
      from (select x.id, row_number() over (order by ord.order_no) rn from public.withdrawal_orders x
            join public.orders ord on ord.id = x.order_id where x.withdrawal_id = p_id) r
      where wo.id = r.id;
  end if;
  return p_id;
end $$;

create function public.void_withdrawal(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); e public.ledger_entries; v_order uuid;
begin
  if not exists (select 1 from public.withdrawals where id = p_id and business_id = b) then
    raise exception 'Withdrawal not found'; end if;
  if exists (select 1 from public.withdrawals where id = p_id and voided_at is not null) then return; end if;
  for e in select * from public.ledger_entries where withdrawal_id = p_id and kind <> 'reversal' loop
    perform public._reverse(e, 'Withdrawal undone');
  end loop;
  update public.withdrawals set voided_at = now() where id = p_id;
  for v_order in select wo.order_id from public.withdrawal_orders wo join public.orders o on o.id = wo.order_id
                 where wo.withdrawal_id = p_id and o.state = 'settled' loop
    update public.order_state_history set undone_at = now()
      where order_id = v_order and to_state = 'settled' and undone_at is null;
    update public.orders set state = 'completed' where id = v_order;
  end loop;
end $$;

-- ---------------------------------------------------------------- expenses and balance corrections
create function public.create_expense(p_id uuid, p_date date, p_category public.expense_category, p_amount integer, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business();
begin
  if exists (select 1 from public.expenses where id = p_id and business_id = b) then return p_id; end if;
  insert into public.expenses (id, business_id, spent_on, category, amount, note)
    values (p_id, b, p_date, p_category, p_amount, trim(coalesce(p_note, '')));
  perform public._post(b, 'my_bank', 'expense', -p_amount, p_date, null, null, null, p_id);
  return p_id;
end $$;

-- Load an ad account in dollars, e.g. $10 at 147.90 = Rs 1,479. Counts as ad spend on the day it is loaded.
create function public.log_ad_topup(p_id uuid, p_date date, p_platform text, p_usd_cents integer, p_rate numeric,
  p_extra integer, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); v_amount integer;
begin
  if exists (select 1 from public.expenses where id = p_id and business_id = b) then return p_id; end if;
  if p_usd_cents is null or p_usd_cents <= 0 then raise exception 'Enter the dollars you loaded'; end if;
  if p_rate is null or p_rate <= 0 or p_rate > 1000 then raise exception 'Check the exchange rate'; end if;
  v_amount := round(p_usd_cents * p_rate / 100)::integer + coalesce(p_extra, 0);
  insert into public.expenses (id, business_id, spent_on, category, amount, note, platform, usd_cents, exchange_rate, extra_charge)
    values (p_id, b, p_date, 'ads', v_amount, trim(coalesce(p_note, '')), trim(coalesce(p_platform, '')),
      p_usd_cents, p_rate, coalesce(p_extra, 0));
  perform public._post(b, 'my_bank', 'expense', -v_amount, p_date, null, null, null, p_id);
  return p_id;
end $$;

create function public.void_expense(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); e public.ledger_entries;
begin
  if exists (select 1 from public.expenses where id = p_id and business_id = b and voided_at is null) then
    select * into e from public.ledger_entries where expense_id = p_id and kind = 'expense';
    perform public._reverse(e, 'Expense removed');
    update public.expenses set voided_at = now() where id = p_id;
  end if;
end $$;

-- Type the real balance; the difference is recorded as a ledger row.
create function public.set_balance(p_account public.ledger_account, p_balance integer, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); k public.ledger_kind := 'adjustment';
begin
  if p_account = 'pd_pending' or p_balance is null then raise exception 'Not allowed'; end if;
  if not exists (select 1 from public.ledger_entries
                 where business_id = b and account = p_account and kind = 'opening_balance') then
    k := 'opening_balance'; end if;
  perform public._post(b, p_account, k, p_balance - public._balance(b, p_account), public.np_today(),
    null, null, null, null, trim(coalesce(p_note, '')));
end $$;

-- ---------------------------------------------------------------- read views (respect row security)
create view public.account_balances with (security_invoker = true) as
  select a.account, coalesce(sum(l.amount), 0)::integer as balance
  from unnest(enum_range(null::public.ledger_account)) as a(account)
  left join public.ledger_entries l on l.account = a.account
  group by a.account;

-- One row per order with its costs. Revenue excludes delivery that the customer paid for.
create view public.order_summary with (security_invoker = true) as
  select o.*, i.items, i.packs, c.covered,
    case when o.payment_type = 'cod' then o.bill_total - o.delivery_charge - c.covered else 0 end as remaining,
    c.fee_share,
    f.sold, f.revenue, f.product_cost, f.delivery_cost, f.packaging, f.profit_date,
    f.revenue - f.product_cost - f.delivery_cost - f.packaging - c.fee_share as profit
  from public.orders o
  cross join lateral (
    select jsonb_agg(jsonb_build_object('name', product_name, 'pack_size', pack_size, 'price', price_per_pack,
             'quantity', quantity) order by created_at, product_name) as items,
           sum(quantity)::integer as packs, sum(quantity * pack_size * cost_per_piece)::integer as cost
    from public.order_items where order_id = o.id) i
  cross join lateral (
    select coalesce(sum(wo.amount_covered), 0)::integer as covered, coalesce(sum(wo.fee_share), 0)::integer as fee_share
    from public.withdrawal_orders wo join public.withdrawals w on w.id = wo.withdrawal_id
    where wo.order_id = o.id and w.voided_at is null) c
  cross join lateral (
    select o.state in ('delivered','completed','settled') as sold,
      case when o.state in ('cancelled','returned')
        then case when o.payment_type = 'prepaid' then o.bill_total - o.refund_amount else 0 end
        else o.items_total end as revenue,
      case when o.state in ('cancelled','returned') then 0 else i.cost end as product_cost,
      case when o.state = 'cancelled' then 0
           when o.state = 'returned' or o.delivery_payer = 'me' then o.delivery_charge else 0 end as delivery_cost,
      case when o.state = 'cancelled' then 0 else o.packaging_cost end as packaging,
      (coalesce(o.closed_at, o.delivered_at) at time zone 'Asia/Kathmandu')::date as profit_date) f;

create view public.product_sales with (security_invoker = true) as
  select p.*, coalesce(sum(i.quantity) filter (where o.state in ('delivered','completed','settled')), 0)::integer as packs_sold
  from public.products p
  left join public.order_items i on i.product_id = p.id
  left join public.orders o on o.id = i.order_id
  group by p.id;

create view public.withdrawal_list with (security_invoker = true) as
  select w.*, (select coalesce(jsonb_agg(jsonb_build_object('order_id', o.id, 'order_no', o.order_no,
      'covered', wo.amount_covered, 'fee', wo.fee_share) order by o.order_no), '[]')
    from public.withdrawal_orders wo join public.orders o on o.id = wo.order_id where wo.withdrawal_id = w.id) as orders
  from public.withdrawals w;

create view public.transactions with (security_invoker = true) as
  select l.*, o.order_no, o.customer_name, e.category as expense_category, e.note as expense_note,
    e.usd_cents, e.exchange_rate, e.platform
  from public.ledger_entries l
  left join public.orders o on o.id = l.order_id
  left join public.expenses e on e.id = l.expense_id;

-- Profit and loss for every day in a range, including days with nothing
create function public.daily_results(p_from date, p_to date)
returns table (day date, revenue integer, product_cost integer, delivery_cost integer, packaging integer,
  fees integer, ads integer, other integer, net_profit integer, delivered integer, returned integer, packs integer)
language sql stable security invoker set search_path = '' as $$
  with o as (select profit_date d, sum(revenue) revenue, sum(product_cost) product_cost, sum(delivery_cost) delivery_cost,
      sum(packaging) packaging, count(*) filter (where sold) delivered, count(*) filter (where state = 'returned') returned,
      sum(packs) filter (where sold) packs
    from public.order_summary where profit_date between p_from and p_to group by 1),
  e as (select spent_on d, sum(amount) filter (where category = 'ads') ads, sum(amount) filter (where category = 'delivery') delivery,
      sum(amount) filter (where category = 'withdrawal_fee') fees, sum(amount) filter (where category = 'other') other
    from public.expenses where voided_at is null and spent_on between p_from and p_to group by 1),
  w as (select withdrawn_on d, sum(fee) fees from public.withdrawals
    where voided_at is null and withdrawn_on between p_from and p_to group by 1),
  t as (select g::date d, coalesce(o.revenue, 0) revenue, coalesce(o.product_cost, 0) product_cost,
      coalesce(o.delivery_cost, 0) + coalesce(e.delivery, 0) delivery_cost, coalesce(o.packaging, 0) packaging,
      coalesce(w.fees, 0) + coalesce(e.fees, 0) fees, coalesce(e.ads, 0) ads, coalesce(e.other, 0) other,
      coalesce(o.delivered, 0) delivered, coalesce(o.returned, 0) returned, coalesce(o.packs, 0) packs
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g
    left join o on o.d = g::date left join e on e.d = g::date left join w on w.d = g::date)
  select d, revenue::integer, product_cost::integer, delivery_cost::integer, packaging::integer, fees::integer, ads::integer,
    other::integer, (revenue - product_cost - delivery_cost - packaging - fees - ads - other)::integer,
    delivered::integer, returned::integer, packs::integer
  from t order by d
$$;

create function public.period_totals(p_from date, p_to date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('revenue', coalesce(sum(revenue), 0), 'product_cost', coalesce(sum(product_cost), 0),
    'delivery_cost', coalesce(sum(delivery_cost), 0), 'packaging', coalesce(sum(packaging), 0), 'fees', coalesce(sum(fees), 0),
    'ads', coalesce(sum(ads), 0), 'other', coalesce(sum(other), 0), 'net_profit', coalesce(sum(net_profit), 0),
    'delivered', coalesce(sum(delivered), 0), 'returned', coalesce(sum(returned), 0), 'packs', coalesce(sum(packs), 0))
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
    'products', (select coalesce(jsonb_agg(to_jsonb(x) order by x.packs desc, x.name), '[]') from (
      select p.name, coalesce(sum(i.quantity) filter (where o.id is not null), 0) packs,
        coalesce(sum(i.quantity * i.price_per_pack) filter (where o.id is not null), 0) revenue,
        coalesce(sum(i.quantity * (i.price_per_pack - i.pack_size * i.cost_per_piece)) filter (where o.id is not null), 0) margin
      from public.products p left join public.order_items i on i.product_id = p.id
      left join public.order_summary o on o.id = i.order_id and o.sold and o.profit_date between p_from and p_to
      group by p.id, p.name, p.active
      having p.active or coalesce(sum(i.quantity) filter (where o.id is not null), 0) > 0) x))
$$;

-- How many orders sit in each state right now
create view public.state_counts with (security_invoker = true) as
  select state, count(*)::integer as count, sum(bill_total)::integer as total from public.orders group by state;

-- Closing balance of each account for every day in a range
create function public.balance_history(p_from date, p_to date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with m as (select greatest(entry_date, p_from) d, sum(amount) filter (where account = 'my_bank') bank,
      sum(amount) filter (where account = 'pd_available') pd
    from public.ledger_entries where entry_date <= p_to group by 1)
  select jsonb_agg(jsonb_build_object('day', x.d, 'bank', x.bank, 'pd', x.pd) order by x.d) from (
    select g::date d, sum(coalesce(m.bank, 0)) over (order by g) bank, sum(coalesce(m.pd, 0)) over (order by g) pd
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g left join m on m.d = g::date) x
$$;

revoke all on public.account_balances, public.order_summary, public.product_sales, public.withdrawal_list,
  public.state_counts, public.transactions from anon, authenticated;
grant select on public.account_balances, public.order_summary, public.product_sales, public.withdrawal_list,
  public.state_counts, public.transactions to authenticated;

-- ---------------------------------------------------------------- who may call what
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('np_today','current_business_id','handle_new_user','_lock_business',
      '_post','_balance','_move','_remaining','_reverse','create_order','advance_order','close_order','undo_last_step',
      'create_withdrawal','void_withdrawal','create_expense','void_expense','set_balance','dashboard',
      'log_ad_topup','daily_results','period_totals','balance_history') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if left(f.proname, 1) <> '_' and f.proname <> 'handle_new_user' then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

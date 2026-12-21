-- 1. No more "Completed" step. When a COD parcel is delivered, its cash is ready at Pick & Drop
--    straight away (what Completed used to do). Delivered COD orders become Settled when a
--    withdrawal covers them, as before.
-- 2. Pick & Drop status sync: their webhook (or a status check) moves orders to Picked Up,
--    Delivered or Returned by itself.

-- ---------------------------------------------------------------- delivered = cash ready
-- Internal: delivers an order that is Picked Up, with its money. Returns the new state.
create function public._deliver(p_order public.orders) returns public.order_state
language plpgsql security definer set search_path = '' as $$
declare o public.orders := p_order; h bigint;
begin
  h := public._move(o, 'delivered');
  update public.orders set delivered_at = now() where id = o.id returning * into o;
  if o.payment_type = 'prepaid' then
    perform public._post(o.business_id, 'pd_available', 'delivery_charge', -o.delivery_charge, public.np_today(), o.id, h);
    perform public._move(o, 'settled');
    return 'settled';
  end if;
  perform public._post(o.business_id, 'pd_pending', 'cod_released', -o.bill_total, public.np_today(), o.id, h);
  perform public._post(o.business_id, 'pd_available', 'cod_released', o.bill_total, public.np_today(), o.id, h);
  perform public._post(o.business_id, 'pd_available', 'delivery_charge', -o.delivery_charge, public.np_today(), o.id, h);
  return 'delivered';
end $$;

create or replace function public.advance_order(p_order uuid, p_from public.order_state)
returns public.order_state language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders; v_to public.order_state;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found then raise exception 'Order not found'; end if;
  if o.state <> p_from then return o.state; end if;

  v_to := case o.state
    when 'processing' then 'packed' when 'packed' then 'delivery_processed'
    when 'delivery_processed' then 'picked_up' when 'picked_up' then 'delivered' end;
  if v_to is null then raise exception 'This order has no next step'; end if;
  if v_to = 'delivered' then return public._deliver(o); end if;
  perform public._move(o, v_to);
  return v_to;
end $$;

-- Internal: cancel or return, with its money (shared by close_order and the Pick & Drop sync)
create function public._close(p_order public.orders, p_to public.order_state, p_refund integer) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders := p_order; b uuid := p_order.business_id; h bigint;
begin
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

create or replace function public.close_order(p_order uuid, p_to public.order_state, p_refund integer default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders;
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
  perform public._close(o, p_to, p_refund);
end $$;

create or replace function public.undo_last_step(p_order uuid, p_from public.order_state)
returns public.order_state language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders; h public.order_state_history; e public.ledger_entries;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found then raise exception 'Order not found'; end if;
  if o.state <> p_from then return o.state; end if;
  if o.payment_type = 'cod' and o.state = 'settled' then
    raise exception 'This order is in a withdrawal. Undo the withdrawal first'; end if;
  if o.payment_type = 'cod' and o.state = 'delivered' and public._remaining(o) <> o.bill_total - o.delivery_charge then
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

-- Withdrawals now cover Delivered COD orders (they used to cover Completed ones)
create or replace function public.create_withdrawal(p_id uuid, p_amount integer, p_fee integer, p_date date, p_note text, p_orders uuid[])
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
  if (select count(*) from public.orders where id = any(v_chosen) and business_id = b and state = 'delivered'
      and payment_type = 'cod') <> cardinality(v_chosen) then
    raise exception 'One of the chosen orders is not ready to withdraw'; end if;

  select coalesce(sum(public._remaining(x)), 0),
         coalesce(sum(public._remaining(x)) filter (where x.id = any(v_chosen)), 0)
    into v_total, v_selected
    from public.orders x where x.business_id = b and x.state = 'delivered' and x.payment_type = 'cod';

  insert into public.withdrawals (id, business_id, withdrawn_on, amount, fee, note)
    values (p_id, b, v_date, p_amount, p_fee, trim(coalesce(p_note, '')));
  perform public._post(b, 'pd_available', 'withdrawal', -p_amount, v_date, null, null, p_id);
  perform public._post(b, 'my_bank', 'withdrawal', p_amount, v_date, null, null, p_id);
  perform public._post(b, 'my_bank', 'withdrawal_fee', -p_fee, v_date, null, null, p_id);

  v_capacity := p_amount + greatest(0, v_total - v_balance);
  v_spill := case when cardinality(v_chosen) = 0 then v_capacity else greatest(0, p_amount - v_selected) end;

  for o in select * from public.orders where business_id = b and state = 'delivered' and payment_type = 'cod'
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

create or replace function public.void_withdrawal(p_id uuid) returns void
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
    update public.orders set state = 'delivered' where id = v_order;
  end loop;
end $$;

-- Existing orders: Delivered COD orders get their cash released now; Completed ones become
-- Delivered, keeping their money entries on the Delivered step so Undo still works.
do $$ declare o public.orders; hd bigint; hc bigint;
begin
  for o in select * from public.orders where payment_type = 'cod' and state = 'delivered' loop
    select id into hd from public.order_state_history where order_id = o.id and to_state = 'delivered' and undone_at is null order by id desc limit 1;
    perform public._post(o.business_id, 'pd_pending', 'cod_released', -o.bill_total, public.np_today(), o.id, hd);
    perform public._post(o.business_id, 'pd_available', 'cod_released', o.bill_total, public.np_today(), o.id, hd);
    perform public._post(o.business_id, 'pd_available', 'delivery_charge', -o.delivery_charge, public.np_today(), o.id, hd);
  end loop;
  for o in select * from public.orders where state = 'completed' or exists (
             select 1 from public.order_state_history h where h.order_id = orders.id and h.to_state = 'completed' and h.undone_at is null) loop
    select id into hd from public.order_state_history where order_id = o.id and to_state = 'delivered' and undone_at is null order by id desc limit 1;
    select id into hc from public.order_state_history where order_id = o.id and to_state = 'completed' and undone_at is null order by id desc limit 1;
    update public.ledger_entries set history_id = hd where history_id = hc;
    update public.order_state_history set from_state = 'delivered' where order_id = o.id and from_state = 'completed';
    delete from public.order_state_history where id = hc;
    update public.orders set state = 'delivered' where id = o.id and state = 'completed';
  end loop;
end $$;

-- ---------------------------------------------------------------- Pick & Drop status sync
alter table public.pnd_shipments add column pnd_status text not null default '';
alter table public.pnd_shipments add column pnd_status_at timestamptz;
-- Secret part of your webhook address; only you see it (Settings)
alter table public.businesses add column pnd_webhook_key uuid not null default gen_random_uuid();

-- Which app step a Pick & Drop status means. Their words vary ("delivered", "Delivered",
-- "package_pickup_success"), so they are compared in lower case with spaces as underscores.
create function public.pnd_step(p_status text) returns public.order_state
language sql immutable set search_path = '' as $$
  select case
    when s in ('delivered', 'package_delivered', 'delivery_success') then 'delivered'::public.order_state
    when s in ('package_returned', 'returned', 'returned_to_vendor', 'return_delivered', 'returned_to_shipper') then 'returned'
    when s in ('package_pickup_success', 'picked_up', 'pickup_success', 'waiting_for_drop_off', 'package_arrived_at_hub',
      'package_received_at_hub', 'received_at_lastmile_station', 'package_ready_to_dispatch_last_mile_station',
      'package_dispatched_to_last_mile_station_transporter', 'package_stationed_in_from_transporter',
      'ready_for_dispatched_last_mile_hero', 'out_for_delivery', 'about_to_deliver', '1st_attempt_failed',
      'package_redelivery', 'package_reattempts_failed', 'delivery_failed_and_cancelled', 'return_at_transit_hub',
      'package_returned_from_transit_hub_to_transporter', 'received_from_transporter_to_dispatched_hub',
      'fd_package_ready_to_return_to_shipper', 'package_returned_from_lastmile_sation_to_transporter',
      'cr_package_ready_to_delivered_to_qcc', 'in_transit', 'dispatched') then 'picked_up'
  end
  from (select lower(regexp_replace(trim(coalesce(p_status, '')), '[\s-]+', '_', 'g')) as s) x
$$;

-- Internal: records the status and moves the order forward if it is behind. Never moves back,
-- never touches cancelled, returned, delivered or settled orders. Prepaid returns wait for you,
-- because the refund is your decision. Returns the order's state afterwards.
create function public._pnd_apply(p_order public.orders, p_status text, p_at timestamptz) returns public.order_state
language plpgsql security definer set search_path = '' as $$
declare o public.orders := p_order; v_to public.order_state := public.pnd_step(p_status);
begin
  update public.pnd_shipments set pnd_status = left(coalesce(p_status, ''), 120), pnd_status_at = coalesce(p_at, now())
    where order_id = o.id and (pnd_status_at is null or pnd_status_at <= coalesce(p_at, now()));
  if v_to is null or o.state not in ('processing', 'packed', 'delivery_processed', 'picked_up') then return o.state; end if;
  if o.state <> 'picked_up' then
    perform public._move(o, 'picked_up');
    select * into o from public.orders where id = o.id;
  end if;
  if v_to = 'delivered' then return public._deliver(o); end if;
  if v_to = 'returned' and o.payment_type = 'cod' then
    perform public._close(o, 'returned', 0);
    return 'returned';
  end if;
  return o.state;
end $$;

-- From the app (signed in): apply a status the app just read from Pick & Drop
create function public.pnd_sync(p_order uuid, p_status text) returns public.order_state
language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found or not exists (select 1 from public.pnd_shipments where order_id = o.id and not test_server) then
    return null; end if;
  return public._pnd_apply(o, p_status, now());
end $$;

-- From Pick & Drop's webhook (not signed in): the key proves it is your webhook address
create function public.pnd_webhook(p_key uuid, p_pnd_order_id text, p_status text, p_at timestamptz default null) returns text
language plpgsql security definer set search_path = '' as $$
declare b uuid; o public.orders;
begin
  select id into b from public.businesses where pnd_webhook_key = p_key for update;
  if b is null then raise exception 'Unknown webhook key'; end if;
  select ord.* into o from public.orders ord join public.pnd_shipments s on s.order_id = ord.id
    where ord.business_id = b and s.pnd_order_id = p_pnd_order_id and not s.test_server;
  if not found then return 'unknown order'; end if;
  return public._pnd_apply(o, p_status, p_at)::text;
end $$;

revoke execute on function public._deliver(public.orders), public._close(public.orders, public.order_state, integer),
  public._pnd_apply(public.orders, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.pnd_sync(uuid, text), public.pnd_webhook(uuid, text, text, timestamptz) from public;
grant execute on function public.pnd_sync(uuid, text) to authenticated;
grant execute on function public.pnd_webhook(uuid, text, text, timestamptz) to anon, authenticated;
grant execute on function public.pnd_step(text) to authenticated;

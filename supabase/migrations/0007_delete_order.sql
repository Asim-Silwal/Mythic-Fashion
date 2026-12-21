-- Deletes an order for good, with its items, history, tracking link and every money entry it made,
-- so balances and totals read as if it never existed. For sample or mistaken orders.
-- Refused when the order is part of a withdrawal (that money really came out), or when a real
-- Pick & Drop parcel is still active (cancel the order first, which cancels the parcel too).
create function public.delete_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found then raise exception 'Order not found'; end if;
  if exists (select 1 from public.withdrawal_orders wo join public.withdrawals w on w.id = wo.withdrawal_id
             where wo.order_id = o.id and w.voided_at is null) then
    raise exception 'This order is part of a withdrawal, so it cannot be deleted. Undo that withdrawal first.';
  end if;
  if o.state not in ('cancelled', 'returned') and exists (
       select 1 from public.pnd_shipments where order_id = o.id and not test_server) then
    raise exception 'This order has a real Pick & Drop parcel. Cancel the order first, then delete it.';
  end if;
  -- Items, history, parcel record and money entries go with it (on delete cascade)
  delete from public.orders where id = o.id;
end $$;

revoke execute on function public.delete_order(uuid) from public, anon, authenticated;
grant execute on function public.delete_order(uuid) to authenticated;

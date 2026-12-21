-- A parcel booked on Pick & Drop's test server is not real. Once the live server is set up,
-- forgetting it lets the order be sent again for real. The order keeps its state and money.
create function public.forget_test_shipment(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business();
begin
  delete from public.pnd_shipments where order_id = p_order and business_id = b and test_server;
  if not found then raise exception 'No test parcel on this order'; end if;
end $$;

revoke execute on function public.forget_test_shipment(uuid) from public, anon, authenticated;
grant execute on function public.forget_test_shipment(uuid) to authenticated;

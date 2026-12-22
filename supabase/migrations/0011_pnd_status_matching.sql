-- Pick & Drop's order details say "Open" for the whole trip; the real progress is in its status
-- history and dates. This reads all of them, understands more wordings, and keeps the last reply
-- so the matching can be checked.

alter table public.pnd_shipments add column pnd_details jsonb;

create or replace function public.pnd_step(p_status text) returns public.order_state
language sql immutable set search_path = '' as $$
  select case
    when s in ('delivered', 'package_delivered', 'delivery_success', 'delivery_successful', 'delivery_completed',
               'delivery_complete', 'delivered_successfully', 'successfully_delivered', 'delivered_to_customer')
      then 'delivered'::public.order_state
    when s in ('package_returned', 'returned', 'returned_to_vendor', 'return_delivered', 'returned_to_shipper',
               'returned_to_merchant', 'return_completed', 'return_complete')
      then 'returned'
    when s in ('package_pickup_success', 'picked_up', 'pickup_success', 'pickup_successful', 'pickup_completed',
               'pickup_complete', 'pickup_done', 'package_picked_up', 'picked', 'package_arrived_at_hub',
               'package_received_at_hub', 'received_at_hub', 'received_at_lastmile_station',
               'package_ready_to_dispatch_last_mile_station', 'package_dispatched_to_last_mile_station_transporter',
               'package_stationed_in_from_transporter', 'ready_for_dispatched_last_mile_hero', 'out_for_delivery',
               'about_to_deliver', '1st_attempt_failed', 'package_redelivery', 'package_reattempts_failed',
               'delivery_failed_and_cancelled', 'return_at_transit_hub', 'package_returned_from_transit_hub_to_transporter',
               'received_from_transporter_to_dispatched_hub', 'fd_package_ready_to_return_to_shipper',
               'package_returned_from_lastmile_sation_to_transporter', 'cr_package_ready_to_delivered_to_qcc',
               'in_transit', 'dispatched', 'arrived_at_hub', 'at_hub')
      then 'picked_up'
    -- Other wordings of a finished pickup, e.g. "Pickup Completed!" or "Package picked up by rider"
    when s like '%pick%' and (s like '%success%' or s like '%complete%' or s like '%picked%' or s like '%done%')
         and s not like '%fail%' and s not like '%assign%' and s not like '%cancel%'
      then 'picked_up'
  end
  from (select trim(both '_' from lower(regexp_replace(coalesce(p_status, ''), '[^a-zA-Z0-9]+', '_', 'g'))) as s) x
$$;

-- From the app: every status found in Pick & Drop's reply. Applies the furthest step
-- (delivered or returned beats picked up) and saves the reply.
create function public.pnd_sync_all(p_order uuid, p_statuses text[], p_details jsonb) returns public.order_state
language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders; v_best text; v_rank int := 0; v_s text; v_r int;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found or not exists (select 1 from public.pnd_shipments where order_id = o.id and not test_server) then
    return null; end if;
  update public.pnd_shipments set pnd_details = p_details where order_id = o.id;
  foreach v_s in array coalesce(p_statuses, '{}') loop
    v_r := case public.pnd_step(v_s) when 'delivered' then 3 when 'returned' then 2 when 'picked_up' then 1 else 0 end;
    if v_r > v_rank then v_rank := v_r; v_best := v_s; end if;
  end loop;
  if v_best is null then return o.state; end if;
  return public._pnd_apply(o, v_best, now());
end $$;

revoke execute on function public.pnd_sync_all(uuid, text[], jsonb) from public, anon;
grant execute on function public.pnd_sync_all(uuid, text[], jsonb) to authenticated;

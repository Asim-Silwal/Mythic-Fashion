-- Orders sent to Pick & Drop through their API. One parcel per order.
create table public.pnd_shipments (
  order_id uuid primary key references public.orders(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  pnd_order_id text not null,        -- Pick & Drop's order code, e.g. ZLU-001
  reference text not null,           -- the reference we sent, e.g. ME-0102
  tracking_url text not null default '',
  branch text not null,
  area text not null,
  cod_amount integer not null,
  test_server boolean not null default false,
  sent_at timestamptz not null default now()
);
create index on public.pnd_shipments (business_id);

alter table public.pnd_shipments enable row level security;
revoke all on public.pnd_shipments from anon, authenticated;
grant select on public.pnd_shipments to authenticated;
create policy "own rows: read" on public.pnd_shipments for select to authenticated
  using (business_id = (select public.current_business_id()));

-- Saves the parcel and moves the order to Delivery Processed if it is not there yet.
create function public.record_pnd_shipment(p_order uuid, p_pnd_order_id text, p_reference text, p_tracking_url text,
  p_branch text, p_area text, p_cod_amount integer, p_test boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare b uuid := public._lock_business(); o public.orders;
begin
  select * into o from public.orders where id = p_order and business_id = b;
  if not found then raise exception 'Order not found'; end if;
  insert into public.pnd_shipments (order_id, business_id, pnd_order_id, reference, tracking_url, branch, area, cod_amount, test_server)
    values (o.id, b, p_pnd_order_id, p_reference, coalesce(p_tracking_url, ''), p_branch, p_area, p_cod_amount, coalesce(p_test, false))
    on conflict (order_id) do nothing;
  if o.state = 'processing' then
    perform public._move(o, 'packed');
    select * into o from public.orders where id = o.id;
  end if;
  if o.state = 'packed' then perform public._move(o, 'delivery_processed'); end if;
end $$;

revoke execute on function public.record_pnd_shipment(uuid, text, text, text, text, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.record_pnd_shipment(uuid, text, text, text, text, text, integer, boolean) to authenticated;

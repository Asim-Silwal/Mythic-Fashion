-- A private, unguessable tracking link per order, for the customer.
-- The public page sees only: shop name, order number, what was ordered, and progress.
-- No name, phone, address, prices or anything else.
alter table public.orders add column track_token uuid not null default gen_random_uuid();
create unique index orders_track_token on public.orders (track_token);

create function public.track_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'shop', b.name,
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
    )
  )
  from public.orders o join public.businesses b on b.id = o.business_id
  where o.track_token = p_token
$$;

revoke all on function public.track_order(uuid) from public;
grant execute on function public.track_order(uuid) to anon, authenticated;

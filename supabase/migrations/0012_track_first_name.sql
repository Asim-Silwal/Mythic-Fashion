-- The tracking page greets the customer by first name ("Hi Sita"). Only the first name:
-- still no surname, phone, address or prices, so a forwarded link shows almost nothing.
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

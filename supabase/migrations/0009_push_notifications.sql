-- Phone notifications: each phone or browser that allowed notifications, and a once-only
-- "delivered" notice per parcel, so a repeated webhook never pings twice.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (business_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
create policy "own rows: read" on public.push_subscriptions for select to authenticated
  using (business_id = (select public.current_business_id()));
create policy "own rows: remove" on public.push_subscriptions for delete to authenticated
  using (business_id = (select public.current_business_id()));

-- Saves this phone (or moves it to your shop if it was saved before)
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare b uuid := public.current_business_id();
begin
  if b is null then raise exception 'Please sign in again'; end if;
  if p_endpoint !~ '^https://' then raise exception 'Not a notification address'; end if;
  insert into public.push_subscriptions (business_id, endpoint, p256dh, auth) values (b, p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set business_id = b, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

alter table public.pnd_shipments add column delivered_notice_at timestamptz;

-- For the webhook: claims the "delivered" notice for this parcel once, and returns what to say
-- and where to send it. Returns null if there is nothing (new) to tell.
create function public.pnd_claim_notice(p_key uuid, p_pnd_order_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b uuid; o public.orders;
begin
  select id into b from public.businesses where pnd_webhook_key = p_key;
  if b is null then raise exception 'Unknown webhook key'; end if;
  select ord.* into o from public.orders ord join public.pnd_shipments s on s.order_id = ord.id
    where ord.business_id = b and s.pnd_order_id = p_pnd_order_id and not s.test_server
      and ord.state in ('delivered', 'settled') and s.delivered_notice_at is null;
  if not found then return null; end if;
  update public.pnd_shipments set delivered_notice_at = now() where order_id = o.id;
  return jsonb_build_object(
    'order_id', o.id, 'order_no', o.order_no, 'customer', o.customer_name, 'cod', o.payment_type = 'cod',
    'cash', case when o.payment_type = 'cod' then o.bill_total - o.delivery_charge else 0 end,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth))
                      from public.push_subscriptions where business_id = b), '[]'::jsonb));
end $$;

-- For the webhook: forgets a phone that no longer accepts notifications
create function public.pnd_forget_push(p_key uuid, p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions s using public.businesses b
  where s.business_id = b.id and b.pnd_webhook_key = p_key and s.endpoint = p_endpoint
$$;

revoke execute on function public.save_push_subscription(text, text, text), public.pnd_claim_notice(uuid, text),
  public.pnd_forget_push(uuid, text) from public;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.pnd_claim_notice(uuid, text), public.pnd_forget_push(uuid, text) to anon, authenticated;

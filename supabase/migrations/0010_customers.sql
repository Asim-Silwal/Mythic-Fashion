-- Customer list for promotions: name, phone and location of everyone who ordered.
-- Filled by itself from orders, and kept even if an order is deleted.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  match_key text not null, -- the phone's digits, or the name when there is no phone
  name text not null,
  phone text not null default '',
  address text not null default '',
  orders integer not null default 1,
  first_order_at timestamptz not null default now(),
  last_order_at timestamptz not null default now(),
  unique (business_id, match_key)
);

alter table public.customers enable row level security;
revoke all on public.customers from anon, authenticated;
grant select on public.customers to authenticated;
create policy "own rows: read" on public.customers for select to authenticated
  using (business_id = (select public.current_business_id()));

-- The last 10 digits, so "+977-9851166110" and "9851166110" are the same customer
create function public.customer_key(p_phone text, p_name text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10), ''),
                  'name:' || lower(trim(coalesce(p_name, ''))))
$$;

create function public._remember_customer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k text := public.customer_key(new.phone, new.customer_name);
begin
  -- A corrected phone or name: update that customer instead of adding a second one
  if tg_op = 'UPDATE' and public.customer_key(old.phone, old.customer_name) <> k
     and not exists (select 1 from public.customers where business_id = new.business_id and match_key = k) then
    update public.customers set match_key = k
      where business_id = new.business_id and match_key = public.customer_key(old.phone, old.customer_name);
  end if;
  insert into public.customers (business_id, match_key, name, phone, address, first_order_at, last_order_at)
    values (new.business_id, k, trim(new.customer_name),
            trim(new.phone), trim(new.address), new.created_at, new.created_at)
  on conflict (business_id, match_key) do update set
    name = excluded.name,
    phone = case when excluded.phone <> '' then excluded.phone else public.customers.phone end,
    address = case when excluded.address <> '' then excluded.address else public.customers.address end,
    orders = public.customers.orders + case when tg_op = 'INSERT' then 1 else 0 end,
    first_order_at = least(public.customers.first_order_at, excluded.first_order_at),
    last_order_at = greatest(public.customers.last_order_at, excluded.last_order_at);
  return new;
end $$;
revoke execute on function public._remember_customer() from public, anon, authenticated;

create trigger remember_customer after insert or update of customer_name, phone, address on public.orders
  for each row execute function public._remember_customer();

-- Everyone who has ordered so far
insert into public.customers (business_id, match_key, name, phone, address, orders, first_order_at, last_order_at)
select distinct on (business_id, k) business_id, k, trim(customer_name), trim(phone), trim(address),
  count(*) over (partition by business_id, k), min(created_at) over (partition by business_id, k), max(created_at) over (partition by business_id, k)
from (select *, public.customer_key(phone, customer_name) k from public.orders) o
order by business_id, k, created_at desc
on conflict do nothing;

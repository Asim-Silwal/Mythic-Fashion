-- Packaging is what the owner buys, not a guess on every order.
-- Profit now counts packaging expenses on the day they are bought; orders no longer carry their own packaging cost.
-- Stock purchases stay out of profit: each delivered order counts the cost of the socks it used.

-- Orders typed in so far carried a per-order packaging cost; it is now counted from the packaging bought instead
update public.orders set packaging_cost = 0 where packaging_cost <> 0;

create or replace function public.daily_results(p_from date, p_to date)
returns table (day date, revenue integer, product_cost integer, delivery_cost integer, packaging integer,
  fees integer, ads integer, other integer, net_profit integer, delivered integer, returned integer, pieces integer)
language sql stable security invoker set search_path = '' as $$
  with o as (select profit_date d, sum(revenue) revenue, sum(product_cost) product_cost, sum(delivery_cost) delivery_cost,
      count(*) filter (where sold) delivered, count(*) filter (where state = 'returned') returned,
      sum(pieces) filter (where sold) pieces
    from public.order_summary where profit_date between p_from and p_to group by 1),
  e as (select spent_on d, sum(amount) filter (where category = 'ads') ads, sum(amount) filter (where category = 'delivery') delivery,
      sum(amount) filter (where category = 'withdrawal_fee') fees, sum(amount) filter (where category = 'other') other,
      sum(amount) filter (where category = 'packaging') packaging
    from public.expenses where voided_at is null and spent_on between p_from and p_to group by 1),
  w as (select withdrawn_on d, sum(fee) fees from public.withdrawals
    where voided_at is null and withdrawn_on between p_from and p_to group by 1),
  t as (select g::date d, coalesce(o.revenue, 0) revenue, coalesce(o.product_cost, 0) product_cost,
      coalesce(o.delivery_cost, 0) + coalesce(e.delivery, 0) delivery_cost, coalesce(e.packaging, 0) packaging,
      coalesce(w.fees, 0) + coalesce(e.fees, 0) fees, coalesce(e.ads, 0) ads, coalesce(e.other, 0) other,
      coalesce(o.delivered, 0) delivered, coalesce(o.returned, 0) returned, coalesce(o.pieces, 0) pieces
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g
    left join o on o.d = g::date left join e on e.d = g::date left join w on w.d = g::date)
  select d, revenue::integer, product_cost::integer, delivery_cost::integer, packaging::integer, fees::integer, ads::integer,
    other::integer, (revenue - product_cost - delivery_cost - packaging - fees - ads - other)::integer,
    delivered::integer, returned::integer, pieces::integer
  from t order by d
$$;

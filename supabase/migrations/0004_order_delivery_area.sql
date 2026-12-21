-- The Pick & Drop area picked when the order was made, reused when sending the parcel.
alter table public.orders add column pnd_branch text not null default '';
alter table public.orders add column pnd_area text not null default '';
grant update (pnd_branch, pnd_area) on public.orders to authenticated;

-- Reviews in steps: stars, what they liked (or what could be better), would they recommend us, up to 3 photos,
-- and a written review the page drafts from those answers and the customer confirms. Every review waits for the owner.

alter table public.reviews
  add column picks text[] not null default '{}'
    check (picks <@ array['quality', 'comfort', 'fit', 'delivery', 'price']::text[] and cardinality(picks) <= 5),
  add column other text not null default '' check (length(other) <= 300),
  add column recommend text not null default '' check (recommend in ('', 'yes', 'maybe', 'no')),
  add column photos text[] not null default '{}' check (cardinality(photos) <= 3);

update public.reviews set photos = array[photo] where photo is not null and cardinality(photos) = 0;

create function public.submit_review_steps(p_token uuid, p_rating integer, p_body text, p_picks text[], p_other text,
  p_recommend text, p_photos text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; x text; v_photos text[] := coalesce(p_photos, '{}');
begin
  if not public._can_review(p_token) then raise exception 'This order can''t be reviewed'; end if;
  if p_rating not between 1 and 5 then raise exception 'Choose 1 to 5 stars'; end if;
  if length(coalesce(p_body, '')) > 600 then raise exception 'Keep it under 600 letters'; end if;
  if length(coalesce(p_other, '')) > 300 then raise exception 'Keep your note under 300 letters'; end if;
  if coalesce(p_recommend, '') not in ('', 'yes', 'maybe', 'no') then raise exception 'Pick an answer'; end if;
  if not coalesce(p_picks, '{}') <@ array['quality', 'comfort', 'fit', 'delivery', 'price']::text[] then raise exception 'Pick from the list'; end if;
  if cardinality(v_photos) > 3 then raise exception 'Add up to 3 photos'; end if;
  foreach x in array v_photos loop
    if x !~ ('^reviews/' || p_token::text || '/[0-9a-f-]{36}\.(webp|jpg|png)$') then
      raise exception 'A photo didn''t upload. Please try again'; end if;
  end loop;
  select * into o from public.orders where track_token = p_token;
  insert into public.reviews (business_id, order_id, product_ids, first_name, area, rating, body, photo, photos, picks, other, recommend)
  values (o.business_id, o.id,
    coalesce((select array_agg(distinct i.product_id) from public.order_items i where i.order_id = o.id), '{}'),
    split_part(regexp_replace(trim(o.customer_name), '\s+', ' ', 'g'), ' ', 1), initcap(lower(o.pnd_area)),
    p_rating, trim(coalesce(p_body, '')), v_photos[1], v_photos, (select coalesce(array_agg(distinct p), '{}') from unnest(coalesce(p_picks, '{}')) p),
    trim(coalesce(p_other, '')), coalesce(p_recommend, ''));
end $$;
revoke all on function public.submit_review_steps(uuid, integer, text, text[], text, text, text[]) from public;
grant execute on function public.submit_review_steps(uuid, integer, text, text[], text, text, text[]) to anon, authenticated;

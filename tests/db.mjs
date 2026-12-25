// In-memory Postgres with just enough of Supabase's auth schema to run the migration.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

export const USER = "00000000-0000-4000-8000-000000000001";
export const OTHER = "00000000-0000-4000-8000-000000000002";

export async function makeDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant execute on function auth.uid() to anon, authenticated;`);
  for (const f of ["0001_init.sql", "0002_pick_and_drop.sql", "0003_per_piece_and_discount.sql", "0004_order_delivery_area.sql", "0005_order_tracking.sql", "0006_forget_test_parcel.sql", "0007_delete_order.sql", "0008_delivered_and_pnd_sync.sql", "0009_push_notifications.sql", "0010_customers.sql", "0011_pnd_status_matching.sql", "0012_track_first_name.sql", "0013_shop_products.sql", "0015_colour_photos.sql", "0016_store.sql", "0017_store_preview.sql", "0018_web_orders.sql", "0019_codes_reviews.sql", "0021_shop_intro.sql", "0022_hero_image.sql", "0023_order_colours.sql", "0024_packaging_from_expenses.sql", "0025_code_deals.sql", "0026_review_steps.sql"])
    await db.exec(readFileSync(new URL("../supabase/migrations/" + f, import.meta.url), "utf8"));
  await db.query("insert into auth.users values ($1,'owner@test.local'),($2,'other@test.local')", [USER, OTHER]);
  // The website sells for the first shop (as in the real database, where the migration marks it)
  await db.query("update public.businesses set store_public = (owner_user_id = $1)", [USER]);
  // Two products per shop, sold by the piece
  await db.exec(`insert into public.products (business_id, name, cost_per_piece, price_per_piece)
    select b.id, x.name, x.cost, x.price from public.businesses b
    cross join (values ('Women socks', 360, 699), ('Men socks', 560, 999)) x(name, cost, price)`);
  await signIn(db, USER);
  return db;
}

export async function signIn(db, id) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${id}',false); set role authenticated;`);
}

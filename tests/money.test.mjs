import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { makeDb, signIn, OTHER, USER } from "./db.mjs";

async function setup() {
  const db = await makeDb();
  const [women, men] = (await db.query("select * from products order by price_per_piece")).rows;
  const s = {
    db, women, men,
    async order({ pay = "cod", payer = "customer", delivery = 150, items = [[women, 1]] } = {}) {
      const id = randomUUID();
      await db.query("select create_order($1,'Sita','98','Kathmandu',$2,$3,$4,50,'',$5)", [id, delivery, payer, pay,
        JSON.stringify(items.map(([p, q]) => ({ product_id: p.id, quantity: q })))]);
      return id;
    },
    get: async (id) => (await db.query("select * from order_summary where id=$1", [id])).rows[0],
    async next(id, times = 1) {
      for (let i = 0; i < times; i++) await db.query("select advance_order($1,$2)", [id, (await s.get(id)).state]);
      return (await s.get(id)).state;
    },
    async undo(id) {
      await db.query("select undo_last_step($1,$2)", [id, (await s.get(id)).state]);
      return (await s.get(id)).state;
    },
    async bal() {
      const { rows } = await db.query("select * from account_balances");
      return Object.fromEntries(rows.map((x) => [x.account, x.balance]));
    },
    async withdraw(amount, fee, orders = []) {
      const id = randomUUID();
      await db.query("select create_withdrawal($1,$2,$3,null,'',$4)", [id, amount, fee, orders]);
      return id;
    },
    dash: async () => (await db.query("select period_totals(np_today(), np_today()) d")).rows[0].d,
  };
  return s;
}

test("(a) prepaid order: Processing to Settled", async () => {
  const s = await setup();
  const id = await s.order({ pay: "prepaid" });
  assert.deepEqual(await s.bal(), { my_bank: 849, pd_pending: 0, pd_available: 0 });
  assert.equal(await s.next(id), "packed");
  assert.equal(await s.next(id), "delivery_processed");
  assert.equal(await s.next(id), "picked_up");
  assert.equal(await s.next(id), "settled");
  assert.deepEqual(await s.bal(), { my_bank: 849, pd_pending: 0, pd_available: -150 });
  assert.equal((await s.get(id)).profit, 849 - 360 - 150 - 50);
  assert.equal(await s.undo(id), "picked_up");
  assert.deepEqual(await s.bal(), { my_bank: 849, pd_pending: 0, pd_available: 0 });
});

test("(b) COD order: Processing to Settled, both delivery examples", async () => {
  const s = await setup();
  const a = await s.order();
  assert.equal((await s.bal()).pd_pending, 849);
  // Delivered: the cash is ready at Pick & Drop straight away (there is no Completed step)
  assert.equal(await s.next(a, 4), "delivered");
  assert.deepEqual(await s.bal(), { my_bank: 0, pd_pending: 0, pd_available: 699 });
  await assert.rejects(s.next(a), /no next step/);
  const w = await s.withdraw(699, 10, [a]);
  assert.equal((await s.get(a)).state, "settled");
  assert.equal((await s.get(a)).profit, 279);
  assert.deepEqual(await s.bal(), { my_bank: 689, pd_pending: 0, pd_available: 0 });
  await assert.rejects(s.undo(a), /Undo the withdrawal/);
  await s.db.query("select void_withdrawal($1)", [w]);
  assert.equal((await s.get(a)).state, "delivered");
  assert.deepEqual(await s.bal(), { my_bank: 0, pd_pending: 0, pd_available: 699 });
  assert.equal(await s.undo(a), "picked_up");
  assert.deepEqual(await s.bal(), { my_bank: 0, pd_pending: 849, pd_available: 0 });

  const free = await s.order({ payer: "me" });
  await s.next(free, 4);
  assert.equal((await s.get(free)).bill_total, 699);
  assert.equal((await s.bal()).pd_available, 549);
  assert.equal((await s.get(free)).profit, 699 - 360 - 150 - 50);
});

test("(c) returned order, and its charge never blocks settling others", async () => {
  const s = await setup();
  const r = await s.order();
  await assert.rejects(s.db.query("select close_order($1,'returned')", [r]), /picked-up/);
  await s.next(r, 3);
  await assert.rejects(s.db.query("select close_order($1,'cancelled')", [r]), /cancelled/);
  await s.db.query("select close_order($1,'returned')", [r]);
  assert.deepEqual(await s.bal(), { my_bank: 0, pd_pending: 0, pd_available: -150 });
  assert.equal((await s.get(r)).profit, -200);
  const a = await s.order(), b = await s.order();
  await s.next(a, 4);
  await s.next(b, 4);
  assert.equal((await s.bal()).pd_available, 1248);
  await s.withdraw(1248, 5, [a, b]);
  assert.equal((await s.get(a)).state, "settled");
  assert.equal((await s.get(b)).state, "settled");
  assert.deepEqual([(await s.get(a)).fee_share, (await s.get(b)).fee_share], [3, 2]);
  const d = await s.dash();
  assert.equal(d.revenue, 1398);
  assert.equal(d.delivery_cost, 150);
  // Packaging counts from what was bought, never from the orders themselves
  assert.equal(d.packaging, 0);
  assert.equal(d.fees, 5);
  assert.equal(d.net_profit, 1398 - 720 - 150 - 5);
  await s.db.query("select create_expense(gen_random_uuid(), np_today(), 'packaging', 70, 'Bags')");
  const p = await s.dash();
  assert.equal(p.packaging, 70);
  assert.equal(p.net_profit, 1398 - 720 - 150 - 5 - 70);
  assert.equal(d.delivered, 2);
});

test("(d) withdraw Rs 12,000 with a Rs 10 fee", async () => {
  const s = await setup();
  await s.db.query("select set_balance('pd_available',12000,'')");
  await assert.rejects(s.withdraw(12001, 10), /Only Rs 12000/);
  await s.withdraw(12000, 10);
  assert.deepEqual(await s.bal(), { my_bank: 11990, pd_pending: 0, pd_available: 0 });
  assert.equal((await s.dash()).fees, 10);
});

test("partial and manual withdrawals settle the oldest fully covered orders", async () => {
  const s = await setup();
  const a = await s.order(), b = await s.order();
  await s.next(a, 4);
  await s.next(b, 4);
  await s.withdraw(1000, 10);
  assert.equal((await s.get(a)).state, "settled");
  assert.equal((await s.get(b)).state, "delivered");
  assert.equal((await s.get(b)).remaining, 398);
  await assert.rejects(s.undo(b), /already withdrawn/);
  await s.withdraw(398, 5, [b]);
  assert.equal((await s.get(b)).state, "settled");
  assert.equal((await s.get(b)).fee_share, 10);
  assert.equal((await s.bal()).pd_available, 0);
});

test("cancel, refund, undo, expenses and old prices", async () => {
  const s = await setup();
  const p = await s.order({ pay: "prepaid", items: [[s.women, 2], [s.men, 1]] });
  assert.equal((await s.bal()).my_bank, 2 * 699 + 999 + 150);
  await s.db.query("update products set price_per_piece=1 where id=$1", [s.men.id]);
  assert.equal((await s.get(p)).items_total, 2397);
  await s.db.query("select close_order($1,'cancelled',2547)", [p]);
  assert.equal((await s.bal()).my_bank, 0);
  assert.equal((await s.get(p)).profit, 0);
  assert.equal(await s.undo(p), "processing");
  assert.equal((await s.bal()).my_bank, 2547);
  const e = randomUUID();
  await s.db.query("select create_expense($1,np_today(),'ads',500,'')", [e]);
  await s.db.query("select create_expense($1,np_today(),'stock_purchase',1000,'')", [randomUUID()]);
  assert.equal((await s.bal()).my_bank, 1047);
  assert.equal((await s.dash()).net_profit, -500);
  await s.db.query("select void_expense($1)", [e]);
  assert.equal((await s.bal()).my_bank, 1547);
  assert.equal((await s.dash()).net_profit, 0);
});

test("double taps do nothing twice; the ledger is locked; shops are separate", async () => {
  const s = await setup();
  const id = await s.order();
  await s.db.query("select advance_order($1,'processing')", [id]);
  await s.db.query("select advance_order($1,'processing')", [id]);
  assert.equal((await s.get(id)).state, "packed");
  await assert.rejects(s.db.query("update ledger_entries set amount=1"), /permission denied/);
  await assert.rejects(s.db.query("update orders set bill_total=1"), /permission denied/);
  await assert.rejects(s.db.query("select _post(null,'my_bank','adjustment',1,null)"), /permission denied/);
  await signIn(s.db, OTHER);
  assert.equal((await s.db.query("select * from order_summary")).rows.length, 0);
  assert.equal((await s.db.query("select * from products")).rows.length, 2);
  await assert.rejects(s.db.query("select advance_order($1,'packed')", [id]), /not found/);
});

test("ad top-up: $10 at 147.90 is Rs 1,479 of ad spend, and the charts agree with the totals", async () => {
  const s = await setup();
  const id = randomUUID();
  const topup = () => s.db.query("select log_ad_topup($1,np_today(),'Meta',1000,147.90,0,'')", [id]);
  await topup();
  await topup();
  assert.equal((await s.bal()).my_bank, -1479);
  await s.db.query("select log_ad_topup($1,np_today(),'Meta',550,148.35,25,'')", [randomUUID()]);
  assert.equal((await s.bal()).my_bank, -1479 - 816 - 25);
  await s.next(await s.order(), 4);
  const d = (await s.db.query("select dashboard(np_today(),np_today(),np_today()-1,np_today()-1,np_today()-13) d")).rows[0].d;
  assert.equal(d.now.ads, 2320);
  assert.equal(d.usd_cents, 1550);
  assert.equal(d.now.net_profit, 339 - 2320 + 150 - 150); // the order margin; packaging counts only when bought
  assert.equal(d.prev.net_profit, 0);
  assert.equal(d.daily.length, 14);
  assert.equal(d.daily.reduce((n, x) => n + x.net_profit, 0), d.now.net_profit);
  assert.equal(d.products[0].pieces, 1);
  assert.equal(d.products[0].margin, 339);
  const h = (await s.db.query("select balance_history(np_today()-29, np_today()) h")).rows[0].h;
  assert.equal(h.length, 30);
  assert.deepEqual([h[0].bank, h[29].bank, h[29].pd], [0, -2320, 699]);
  await assert.rejects(s.db.query("select log_ad_topup($1,np_today(),'Meta',0,147.9,0,'')", [randomUUID()]), /dollars/);
});

test("Pick & Drop: recording a parcel moves the order to Delivery Processed once, without moving money", async () => {
  const s = await setup();
  const id = await s.order();
  const before = await s.bal();
  const send = () => s.db.query("select record_pnd_shipment($1,'ZLU-001','ME-0001','https://x/t','KATHMANDU VALLEY','kathmandu',849,true)", [id]);
  await send();
  await send();
  assert.equal((await s.get(id)).state, "delivery_processed");
  assert.deepEqual(await s.bal(), before);
  const rows = (await s.db.query("select * from pnd_shipments")).rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].pnd_order_id, "ZLU-001");
  const steps = (await s.db.query("select to_state from order_state_history where order_id=$1 order by id", [id])).rows.map((r) => r.to_state);
  assert.deepEqual(steps, ["processing", "packed", "delivery_processed"]);
  assert.equal(await s.undo(id), "packed");
  await signIn(s.db, OTHER);
  assert.equal((await s.db.query("select * from pnd_shipments")).rows.length, 0);
  await assert.rejects(s.db.query("select record_pnd_shipment($1,'X','R','','B','A',1,true)", [id]), /not found/);
});

test("discount: comes off the bill and the profit, never below zero", async () => {
  const s = await setup();
  const id = randomUUID();
  const make = (discount) => s.db.query("select create_order($1,'Sita','9800000000','Kathmandu',150,'customer','cod',50,'',$2,$3)",
    [id, JSON.stringify([{ product_id: s.women.id, quantity: 3 }]), discount]);
  await assert.rejects(make(3 * 699 + 1), /Discount/);
  await make(97);
  const o = await s.get(id);
  assert.deepEqual([o.items_total, o.discount, o.bill_total, o.pieces], [2097, 97, 2000 + 150, 3]);
  assert.equal((await s.bal()).pd_pending, 2150);
  await s.next(id, 4);
  const done = await s.get(id);
  assert.equal(done.revenue, 2000);
  assert.equal(done.profit, 2000 - 3 * 360 - 50);
  assert.equal((await s.bal()).pd_available, 2000);
});

test("tracking link: a signed-out customer sees progress and items only, never private details", async () => {
  const s = await setup();
  const id = await s.order({ items: [[s.women, 2]] });
  await s.next(id, 2);
  const token = (await s.db.query("select track_token from orders where id=$1", [id])).rows[0].track_token;
  await s.db.exec("reset role; select set_config('request.jwt.claim.sub','',false); set role anon;");
  const t = (await s.db.query("select track_order($1) t", [token])).rows[0].t;
  assert.deepEqual(Object.keys(t).sort(), ["can_review", "created_at", "customer", "history", "items", "order_no", "reviewed", "shop", "state"]);
  assert.equal(t.state, "delivery_processed");
  assert.deepEqual(t.items, [{ name: "Women socks", quantity: 2 }]);
  assert.ok(t.history.length >= 2 && t.history.every((h) => Object.keys(h).sort().join() === "at,state"));
  assert.equal(t.customer, "Sita"); // first name only
  assert.ok(!JSON.stringify(t).includes("Kathmandu") && !JSON.stringify(t).includes("98"));
  // A wrong code finds nothing, and the customer still cannot read orders directly
  assert.equal((await s.db.query("select track_order(gen_random_uuid()) t")).rows[0].t, null);
  await assert.rejects(s.db.query("select * from orders"));
});

test("a test-server parcel can be dropped to book it for real; a live parcel cannot", async () => {
  const s = await setup();
  const [a, b] = [await s.order(), await s.order()];
  await s.db.query("select record_pnd_shipment($1,'ZLU-1','ME-1','','B','A',100,true)", [a]);
  await s.db.query("select record_pnd_shipment($1,'LIVE-1','ME-2','','B','A',100,false)", [b]);
  const before = await s.bal();
  await s.db.query("select forget_test_shipment($1)", [a]);
  assert.equal((await s.db.query("select count(*)::int n from pnd_shipments where order_id=$1", [a])).rows[0].n, 0);
  assert.equal((await s.get(a)).state, "delivery_processed");
  assert.deepEqual(await s.bal(), before);
  await assert.rejects(s.db.query("select forget_test_shipment($1)", [b]));
});

test("delete order: removes it and its money; refuses withdrawn or live-parcel orders", async () => {
  const s = await setup();
  const start = await s.bal();
  const prepaid = await s.order({ pay: "prepaid" });
  await s.next(prepaid, 2);
  await s.db.query("select delete_order($1)", [prepaid]);
  assert.equal(await s.get(prepaid), undefined);
  assert.deepEqual(await s.bal(), start);
  assert.equal((await s.db.query("select count(*)::int n from ledger_entries where order_id=$1", [prepaid])).rows[0].n, 0);

  const live = await s.order();
  await s.db.query("select record_pnd_shipment($1,'LIVE-9','ME-9','','B','A',100,false)", [live]);
  await assert.rejects(s.db.query("select delete_order($1)", [live]), /Cancel the order first/);

  const done = await s.order();
  await s.next(done, 4);
  await s.withdraw(699, 0, [done]);
  await assert.rejects(s.db.query("select delete_order($1)", [done]), /withdrawal/);
});

test("Pick & Drop sync: statuses move orders forward with their money, never back", async () => {
  const s = await setup();
  const a = await s.order();
  await s.db.query("select record_pnd_shipment($1,'ABC-1','ME-1','','B','A',150,false)", [a]);
  const sync = async (status) => (await s.db.query("select pnd_sync($1,$2) r", [a, status])).rows[0].r;
  assert.equal(await sync("Open"), "delivery_processed");
  assert.equal(await sync("package_pickup_success"), "picked_up");
  assert.equal(await sync("out_for_delivery"), "picked_up");
  assert.equal(await sync("Delivered"), "delivered");
  assert.deepEqual(await s.bal(), { my_bank: 0, pd_pending: 0, pd_available: 699 });
  assert.equal(await sync("package_pickup_success"), "delivered"); // late message: ignored
  assert.equal((await s.db.query("select pnd_status from pnd_shipments where order_id=$1", [a])).rows[0].pnd_status, "package_pickup_success");

  // Webhook: needs the shop's key; a COD return closes the order with its return charge
  const b = await s.order();
  await s.db.query("select record_pnd_shipment($1,'ABC-2','ME-2','','B','A',150,false)", [b]);
  const key = (await s.db.query("select pnd_webhook_key k from businesses")).rows[0].k;
  await s.db.exec("reset role; select set_config('request.jwt.claim.sub','',false); set role anon;");
  await assert.rejects(s.db.query("select pnd_webhook(gen_random_uuid(),'ABC-2','delivered')"));
  assert.equal((await s.db.query("select pnd_webhook($1,'ABC-2','package_returned') r", [key])).rows[0].r, "returned");
  assert.equal((await s.db.query("select pnd_webhook($1,'NOPE-9','delivered') r", [key])).rows[0].r, "unknown order");
  await assert.rejects(s.db.query("select pnd_sync($1,'delivered')", [a])); // signed out: not allowed
});

test("a test-server parcel is never synced", async () => {
  const s = await setup();
  const a = await s.order();
  await s.db.query("select record_pnd_shipment($1,'ZLU-1','ME-1','','B','A',150,true)", [a]);
  assert.equal((await s.db.query("select pnd_sync($1,'delivered') r", [a])).rows[0].r, null);
  assert.equal((await s.get(a)).state, "delivery_processed");
});

test("delivered notice: claimed once per parcel, only for delivered real parcels", async () => {
  const s = await setup();
  const a = await s.order();
  await s.db.query("select record_pnd_shipment($1,'ABC-7','ME-7','','B','A',150,false)", [a]);
  await s.db.query("select save_push_subscription('https://push.example/1','p','k')");
  const key = (await s.db.query("select pnd_webhook_key k from businesses")).rows[0].k;
  await s.db.exec("reset role; select set_config('request.jwt.claim.sub','',false); set role anon;");
  const claim = async () => (await s.db.query("select pnd_claim_notice($1,'ABC-7') n", [key])).rows[0].n;
  assert.equal(await claim(), null); // not delivered yet
  await s.db.query("select pnd_webhook($1,'ABC-7','delivered')", [key]);
  const n = await claim();
  assert.equal(n.cash, 699);
  assert.equal(n.subs.length, 1);
  assert.equal(await claim(), null); // a repeated webhook does not ping again
  await s.db.query("select pnd_forget_push($1,'https://push.example/1')", [key]);
  await assert.rejects(s.db.query("select * from push_subscriptions"));
});

test("customers are remembered from orders and kept after an order is deleted", async () => {
  const s = await setup();
  const a = await s.order();
  await s.order();
  await s.db.query("update orders set phone='+977-98', address='Sanepa' where id=$1", [a]);
  let c = (await s.db.query("select name, phone, address, orders from customers")).rows;
  assert.equal(c.length, 1);
  assert.deepEqual(c[0], { name: "Sita", phone: "+977-98", address: "Sanepa", orders: 2 });
  await s.db.query("select close_order($1,'cancelled',0)", [a]);
  await s.db.query("select delete_order($1)", [a]);
  c = (await s.db.query("select orders from customers")).rows;
  assert.equal(c.length, 1);
});

test("Pick & Drop: status history is read, the furthest step wins", async () => {
  const s = await setup();
  const a = await s.order();
  await s.db.query("select record_pnd_shipment($1,'ABC-9','ME-9','','B','A',150,false)", [a]);
  const all = async (list) => (await s.db.query("select pnd_sync_all($1,$2,'{}'::jsonb) r", [a, list])).rows[0].r;
  assert.equal(await all(["Open", "Pickup Assigned"]), "delivery_processed");
  assert.equal(await all(["Open", "Pickup Completed!"]), "picked_up");
  assert.equal(await all(["Open", "Package Pickup Success", "Delivered"]), "delivered");
  const step = async (t) => (await s.db.query("select pnd_step($1) r", [t])).rows[0].r;
  assert.equal(await step("package_pickup_1st_attempt_failed"), null);
  assert.equal(await step("waiting_for_drop_off"), null);
  assert.equal(await step("Out For Delivery"), "picked_up");
});

test("website products: need a price, a photo and a colour in stock; colours stay in their own shop", async () => {
  const s = await setup();
  const on = (fields) => s.db.query(`update products set ${fields} where id=$1`, [s.women.id]);
  await assert.rejects(on("on_website = true"), /photo/);
  await on("photos = array['x/a.webp']");
  await assert.rejects(on("on_website = true"), /colour with stock/);
  await s.db.query("insert into product_colours (product_id, name, hex, stock) values ($1,'Pink','#e3a3a6',0)", [s.women.id]);
  await assert.rejects(on("on_website = true"), /colour with stock/);
  await s.db.query("update product_colours set stock = 4 where product_id=$1", [s.women.id]);
  await on("on_website = true");
  // Selling out later keeps it on the website, shown as sold out
  await s.db.query("update product_colours set stock = 0 where product_id=$1", [s.women.id]);
  await on("description = 'Soft'");
  await assert.rejects(on("price_per_piece = 0"), /selling price/);
  await assert.rejects(s.db.query("insert into product_colours (product_id, name) values ($1,'pink ')", [s.women.id]));
  await assert.rejects(s.db.query("insert into product_colours (product_id, name, hex) values ($1,'Red','red')", [s.women.id]));
  // Another shop sees none of it and cannot add colours to this product
  await signIn(s.db, OTHER);
  assert.equal((await s.db.query("select * from product_colours")).rows.length, 0);
  await assert.rejects(s.db.query("insert into product_colours (product_id, name) values ($1,'Blue')", [s.women.id]));
  assert.equal((await s.db.query("update product_colours set stock = 99 returning id")).rows.length, 0);
});

test("shop catalogue: visitors see only website products of the shop, never costs", async () => {
  const s = await setup();
  await s.db.query("update products set photos = array['x/a.webp'] where id=$1", [s.women.id]);
  await s.db.query("insert into product_colours (product_id, name, hex, stock) values ($1,'Pink','#e3a3a6',120),($1,'Blue','#8e9db1',0)", [s.women.id]);
  await s.db.query("update products set on_website = true where id=$1", [s.women.id]);
  await s.db.query("insert into hero_slides (photo, headline, link) values ('x/h.webp','Warm feet','/shop/ladies')");
  await assert.rejects(s.db.query("insert into hero_slides (photo, link) values ('x/h.webp','https://evil.example')"));
  const slugs = (await s.db.query("select name, slug from products order by name")).rows;
  assert.deepEqual(slugs.map((r) => r.slug), ["men-socks", "women-socks"]);
  await s.db.query("insert into products (name, cost_per_piece, price_per_piece) values ('Women socks', 1, 2)");
  assert.equal((await s.db.query("select slug from products order by created_at desc limit 1")).rows[0].slug, "women-socks-2");
  await s.db.exec("reset role; set role anon;");
  const c = (await s.db.query("select shop_catalog() c")).rows[0].c;
  assert.equal(c.shop.free_delivery_min, 799);
  assert.equal(c.products.length, 1);
  assert.equal(c.products[0].slug, "women-socks");
  assert.equal(c.products[0].cost_per_piece, undefined);
  assert.deepEqual(c.products[0].colours.map((x) => [x.name, x.stock]), [["Blue", 0], ["Pink", 50]]);
  assert.deepEqual(c.slides.map((x) => x.headline), ["Warm feet"]);
  await assert.rejects(s.db.query("select * from products"));
  await assert.rejects(s.db.query("select * from hero_slides"));
  // Asking for a preview without being the owner changes nothing
  assert.equal((await s.db.query("select shop_catalog(true) c")).rows[0].c.products.length, 1);
  // The owner previews every product that has a photo
  await s.db.query("reset role");
  await s.db.query("update products set photos = array['x/m.webp'] where id=$1", [s.men.id]);
  await signIn(s.db, USER);
  const p = (await s.db.query("select shop_catalog(true) c")).rows[0].c;
  assert.equal(p.preview, true);
  assert.deepEqual(p.products.map((x) => x.slug).sort(), ["men-socks", "women-socks"]);
  await signIn(s.db, OTHER);
  assert.equal((await s.db.query("select shop_catalog(true) c")).rows[0].c.preview, false);
});

test("website orders: only the shop's server can place them; prices, stock and free delivery are worked out here", async () => {
  const s = await setup();
  await s.db.query("update products set photos = array['x/a.webp'] where id=$1", [s.women.id]);
  const pink = (await s.db.query("insert into product_colours (product_id, name, hex, stock) values ($1,'Pink','#e3a3a6',5) returning id", [s.women.id])).rows[0].id;
  await s.db.query("update products set on_website = true, price_per_piece = 130 where id=$1", [s.women.id]);
  await s.db.exec("reset role; update businesses set shop_key_hash = encode(sha256(convert_to('secret', 'UTF8')), 'hex'); set role anon;");
  const place = (key, { qty = 2, phone = "9812345678", valley = true, rate = 100, id = randomUUID() } = {}) =>
    s.db.query("select place_web_order($1,$2,'Pratistha  Shrestha',$3,'TINKUNE','BANESHWOR','Near the school','',$4::jsonb,$5,$6) r",
      [key, id, phone, JSON.stringify([{ product_id: s.women.id, colour_id: pink, quantity: qty }]), rate, valley]).then((x) => x.rows[0].r);

  await assert.rejects(place("guess"), /closed/);
  await assert.rejects(place("secret", { phone: "12345" }), /10-digit/);
  await assert.rejects(place("secret", { qty: 6 }), /Only 5 pairs left in Pink/);

  // 2 pairs = Rs 260: under Rs 799, so the customer pays delivery
  const a = await place("secret", { qty: 2, phone: "+977 981-234-5678" });
  assert.equal(a.items_total, 260);
  assert.equal(a.delivery_free, false);
  assert.equal(a.bill_total, 360);
  await s.db.exec("reset role;");
  let o = (await s.db.query("select * from orders where order_no=$1", [a.order_no])).rows[0];
  assert.equal(o.phone, "9812345678");
  assert.equal(o.customer_name, "Pratistha Shrestha");
  assert.equal(o.source, "website");
  assert.equal(o.state, "processing");
  assert.equal(o.delivery_payer, "customer");
  assert.equal((await s.db.query("select product_name from order_items where order_id=$1", [o.id])).rows[0].product_name, "Women socks · Pink");
  const stock = async () => (await s.db.query("select stock from product_colours where id=$1", [pink])).rows[0].stock;
  assert.equal(await stock(), 3);

  // Cancelling puts the pairs back; the same order sent twice is placed once
  await signIn(s.db, USER);
  await s.db.query("select close_order($1,'cancelled',0)", [o.id]);
  assert.equal(await stock(), 5);
  await s.db.exec("reset role; update product_colours set stock = 20; set role anon;");
  const id = randomUUID();
  const b = await place("secret", { qty: 7, phone: "9800000001", id });
  assert.equal(b.delivery_free, true);
  assert.equal(b.bill_total, 910);
  assert.equal((await place("secret", { qty: 7, phone: "9800000001", id })).order_no, b.order_no);
  // Outside the Valley there is no free delivery
  const c = await place("secret", { qty: 7, phone: "9800000002", valley: false, rate: 150 });
  assert.equal(c.bill_total, 1060);
  // Three orders an hour per number at most
  await place("secret", { qty: 1, phone: "9800000003" });
  await place("secret", { qty: 1, phone: "9800000003" });
  await place("secret", { qty: 1, phone: "9800000003" });
  await assert.rejects(place("secret", { qty: 1, phone: "9800000003" }), /several orders/);
  // Visitors still cannot read orders
  await assert.rejects(s.db.query("select * from orders"));
});

test("discount codes and reviews", async () => {
  const s = await setup();
  await s.db.query("update products set photos = array['x/a.webp'] where id=$1", [s.women.id]);
  const pink = (await s.db.query("insert into product_colours (product_id, name, hex, stock) values ($1,'Pink','#e3a3a6',40) returning id", [s.women.id])).rows[0].id;
  await s.db.query("update products set on_website = true, price_per_piece = 130 where id=$1", [s.women.id]);
  await s.db.query("insert into discount_codes (code, kind, value, min_order, max_uses) values ('WINTER50','amount',50,500,1),('TEN','percent',10,0,null)");
  await assert.rejects(s.db.query("insert into discount_codes (code, kind, value) values ('lower','amount',5)"));
  await s.db.exec("reset role; update businesses set shop_key_hash = encode(sha256(convert_to('secret', 'UTF8')), 'hex'); set role anon;");
  const check = async (code, items) => (await s.db.query("select check_code($1,$2) r", [code, items])).rows[0].r;
  assert.equal((await check("winter50", 650)).discount, 50);
  assert.match((await check("WINTER50", 260)).message, /Rs 500 or more/);
  assert.match((await check("NOPE", 900)).message, /isn't valid/);
  assert.equal((await check("TEN", 650)).discount, 65);
  const place = (qty, phone, code = "", valley = true) => s.db.query(
    "select place_web_order('secret',$1,'Sita Rai',$2,'TINKUNE','KOTESHWOR','Near the temple','',$3::jsonb,100,$4,$5) r",
    [randomUUID(), phone, JSON.stringify([{ product_id: s.women.id, colour_id: pink, quantity: qty }]), valley, code]).then((x) => x.rows[0].r);
  // 7 pairs = Rs 910, minus 50 = 860: still free in the Valley
  const a = await place(7, "9811111111", "winter50");
  assert.equal(a.discount, 50);
  assert.equal(a.bill_total, 860);
  assert.equal(a.delivery_free, true);
  await assert.rejects(place(7, "9811111112", "WINTER50"), /fully used/);
  // 6 pairs = 780 minus 10% (78) = 702: under 799, so delivery is charged
  const b = await place(6, "9811111113", "TEN");
  assert.equal(b.bill_total, 702 + 100);

  // Reviews: only after delivery, once, and hidden until approved
  await s.db.exec("reset role;");
  const o = (await s.db.query("select id, track_token from orders where order_no=$1", [a.order_no])).rows[0];
  assert.equal((await s.db.query("select discount_code from orders where id=$1", [o.id])).rows[0].discount_code, "WINTER50");
  await s.db.exec("set role anon;");
  await assert.rejects(s.db.query("select submit_review($1,5,'Lovely')", [o.track_token]), /can't be reviewed/);
  await signIn(s.db, USER);
  await s.db.query("select advance_order($1,'processing')", [o.id]);
  await s.db.query("select advance_order($1,'packed')", [o.id]);
  await s.db.query("select advance_order($1,'delivery_processed')", [o.id]);
  await s.db.query("select advance_order($1,'picked_up')", [o.id]);
  await s.db.exec("reset role; set role anon;");
  assert.equal((await s.db.query("select track_order($1) r", [o.track_token])).rows[0].r.can_review, true);
  await assert.rejects(s.db.query("select submit_review($1,5,'x','reviews/someone-else/x.webp')", [o.track_token]), /photo/);
  await s.db.query("select submit_review($1,5,'So soft and warm')", [o.track_token]);
  await assert.rejects(s.db.query("select submit_review($1,4,'Again')", [o.track_token]), /can't be reviewed/);
  let cat = (await s.db.query("select shop_catalog() c")).rows[0].c;
  assert.equal(cat.reviews.length, 0);
  await signIn(s.db, USER);
  await s.db.query("update reviews set status='approved'");
  await s.db.exec("reset role; set role anon;");
  cat = (await s.db.query("select shop_catalog() c")).rows[0].c;
  assert.deepEqual(cat.reviews.map((r) => [r.name, r.area, r.rating, r.body]), [["Sita", "Koteshwor", 5, "So soft and warm"]]);
  assert.equal(cat.reviews[0].products[0], s.women.id);
  await assert.rejects(s.db.query("select * from reviews"));
  await assert.rejects(s.db.query("select * from discount_codes"));

  // Reviews in steps: picks from the list, up to 3 photos in their own folder, and it waits for the owner
  await s.db.exec("reset role;");
  const ob = (await s.db.query("select id, track_token from orders where order_no=$1", [b.order_no])).rows[0];
  await signIn(s.db, USER);
  for (const st of ["processing", "packed", "delivery_processed", "picked_up"]) await s.db.query("select advance_order($1,$2)", [ob.id, st]);
  await s.db.exec("reset role; set role anon;");
  const steps = (picks, photos, rec = "yes") => s.db.query("select submit_review_steps($1,4,$2,$3,$4,$5,$6)", [ob.track_token, "Good socks.", picks, "Lovely colours", rec, photos]);
  await assert.rejects(steps(["quality", "magic"], []), /Pick from the list/);
  await assert.rejects(steps(["quality"], [], "perhaps"), /Pick an answer/);
  const pic = (n) => `reviews/${ob.track_token}/${"0".repeat(8)}-0000-0000-0000-${String(n).padStart(12, "0")}.webp`;
  await assert.rejects(steps(["quality"], [pic(1), pic(2), pic(3), pic(4)]), /up to 3/);
  await assert.rejects(steps(["quality"], ["reviews/someone-else/x.webp"]), /photo/);
  await steps(["quality", "comfort", "quality"], [pic(1), pic(2)]);
  await assert.rejects(steps(["price"], []), /can.t be reviewed/);
  await signIn(s.db, USER);
  const rv = (await s.db.query("select rating, body, picks, other, recommend, photo, photos, status from reviews where order_id=$1", [ob.id])).rows[0];
  assert.deepEqual([rv.rating, rv.body, rv.picks.sort(), rv.other, rv.recommend, rv.photo, rv.photos, rv.status],
    [4, "Good socks.", ["comfort", "quality"], "Lovely colours", "yes", pic(1), [pic(1), pic(2)], "pending"]);
});

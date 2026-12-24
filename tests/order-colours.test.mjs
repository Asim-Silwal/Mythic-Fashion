import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { makeDb, signIn, OTHER, USER } from "./db.mjs";

const COLOURS = ["Black", "White", "Grey", "Navy", "Beige", "Pink"];

test("orders by colour: lines, bill and stock per colour; cancel, undo, return and delete put pairs back", async () => {
  const db = await makeDb();
  const [women, men] = (await db.query("select * from products order by price_per_piece")).rows;
  const c = {};
  for (const n of COLOURS) c[n] = (await db.query("insert into product_colours (product_id, name, hex, stock) values ($1,$2,'#222222',5) returning id", [women.id, n])).rows[0].id;
  const menBlack = (await db.query("insert into product_colours (product_id, name, hex, stock) values ($1,'Black','#111111',1) returning id", [men.id])).rows[0].id;
  const place = async (items, { id = randomUUID(), fn = "create_order_by_colour" } = {}) => {
    await db.query(`select ${fn}($1,'Sita','98','Kathmandu',150,'customer','cod',50,'',$2)`, [id, JSON.stringify(items)]);
    return id;
  };
  const stock = async () => Object.fromEntries((await db.query("select name, stock from product_colours where product_id=$1", [women.id])).rows.map((r) => [r.name, r.stock]));
  const same = (n) => Object.fromEntries(COLOURS.map((x) => [x, n]));
  const six = COLOURS.map((n) => ({ product_id: women.id, colour_id: c[n], quantity: 1 }));

  const a = await place(six);
  await place(six, { id: a }); // a double tap
  const o = (await db.query("select * from order_summary where id=$1", [a])).rows[0];
  assert.equal(Number(o.pieces), 6);
  assert.equal(o.items_total, 6 * women.price_per_piece);
  assert.equal(o.bill_total, 6 * women.price_per_piece + 150);
  const lines = (await db.query("select * from order_items where order_id=$1", [a])).rows;
  assert.deepEqual(new Set(lines.map((l) => l.colour_id)), new Set(Object.values(c)));
  assert.ok(lines.every((l) => l.product_id === women.id && l.product_name === `Women socks · ${l.colour_name}`));
  assert.deepEqual(await stock(), same(4));

  await db.query("select close_order($1,'cancelled',0)", [a]);
  assert.deepEqual(await stock(), same(5));
  await db.query("select undo_last_step($1,'cancelled')", [a]);
  assert.deepEqual(await stock(), same(4));
  for (const s of ["processing", "packed", "delivery_processed"]) await db.query("select advance_order($1,$2)", [a, s]);
  await db.query("select close_order($1,'returned',0)", [a]);
  assert.deepEqual(await stock(), same(5));
  await db.query("select delete_order($1)", [a]); // already back in stock: not counted twice
  assert.deepEqual(await stock(), same(5));

  // Different products, and the same colour sent twice, in one order
  const b = await place([{ product_id: women.id, colour_id: c.Black, quantity: 1 }, { product_id: women.id, colour_id: c.Black, quantity: 1 }, { product_id: men.id, colour_id: menBlack, quantity: 1 }]);
  assert.deepEqual((await db.query("select product_name, quantity from order_items where order_id=$1 order by 1", [b])).rows,
    [{ product_name: "Men socks · Black", quantity: 1 }, { product_name: "Women socks · Black", quantity: 2 }]);
  assert.deepEqual(await stock(), { ...same(5), Black: 3 });

  // Refused whole: nothing is saved and no stock moves
  await assert.rejects(place([{ product_id: women.id, colour_id: c.White, quantity: 1 }, { product_id: women.id, colour_id: c.Black, quantity: 4 }]), /Only 3 pairs of Women socks left in Black/);
  await assert.rejects(place([{ product_id: men.id, colour_id: menBlack, quantity: 1 }]), /Men socks in Black is out of stock/);
  await assert.rejects(place([{ product_id: men.id, colour_id: c.White, quantity: 1 }]), /colour of Men socks is no longer available/);
  await assert.rejects(place([{ product_id: women.id, colour_id: c.White, quantity: 0 }]), /at least 1 pair/);
  assert.deepEqual(await stock(), { ...same(5), Black: 3 });

  await db.query("select delete_order($1)", [b]);
  assert.deepEqual(await stock(), same(5));

  // Without a colour, through either name, works as before and leaves stock alone
  const plain = await place([{ product_id: women.id, quantity: 2 }], { fn: "create_order" });
  assert.deepEqual((await db.query("select product_name, colour_id, quantity from order_items where order_id=$1", [plain])).rows, [{ product_name: "Women socks", colour_id: null, quantity: 2 }]);
  assert.deepEqual(await stock(), same(5));

  // Another shop cannot use these products; visitors cannot place orders this way
  await signIn(db, OTHER);
  await assert.rejects(place(six), /no longer available/);
  await db.exec("reset role; set role anon;");
  await assert.rejects(place(six), /permission denied/);
  await signIn(db, USER);
});

import test from "node:test";
import assert from "node:assert/strict";
import { groupItems, itemsText } from "../lib/group-items.ts";

const line = (product_id, name, colour, quantity = 1, price = 250) =>
  ({ product_id, product_name: colour ? `${name} · ${colour}` : name, colour_name: colour, quantity, price_per_piece: price });

test("six colours of one product are one group of six", () => {
  const colours = ["Black", "White", "Grey", "Navy", "Beige", "Pink"];
  const [g, ...rest] = groupItems(colours.map((c) => line("a", "Classic Crew Socks", c)));
  assert.equal(rest.length, 0);
  assert.deepEqual([g.name, g.quantity, g.total, g.price], ["Classic Crew Socks", 6, 1500, 250]);
  assert.deepEqual(g.lines.map((l) => l.colour), colours);
});

test("different products stay apart, even with the same name; same product joins when lines are mixed up", () => {
  const g = groupItems([line("a", "Crew", "Black"), line("b", "Crew", "Black"), line("a", "Crew", "White", 2), line(null, "Crew", ""), line(null, "Crew", "")]);
  assert.deepEqual(g.map((x) => x.quantity), [3, 1, 1, 1]);
});

test("different prices are kept and added up; the text for couriers names every colour", () => {
  const lines = [line("a", "Crew", "Black", 1, 200), line("a", "Crew", "White", 2, 300), line("b", "Ankle", "", 2, 150)];
  const [g] = groupItems(lines);
  assert.deepEqual([g.price, g.total, g.lines[1].total], [null, 800, 600]);
  assert.equal(itemsText(lines), "3 × Crew (Black × 1, White × 2); 2 × Ankle");
});

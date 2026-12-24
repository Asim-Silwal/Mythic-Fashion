/** One saved order line: a product in one colour (older orders have no colour) */
export type Line = {
  product_id: string | null; product_name: string; colour_name: string; quantity: number; price_per_piece: number;
  /** Null when the colour was removed from the product since */
  colour?: { hex: string; sort: number } | null;
};
/** What to select from order_summary so each order carries its own lines */
export const WITH_LINES = "*, lines:order_items(product_id, product_name, colour_name, quantity, price_per_piece, colour:product_colours(hex, sort))";
export type Group = {
  key: string; name: string; quantity: number; total: number;
  /** The price per pair, or null when the colours were sold at different prices */
  price: number | null;
  lines: { colour: string; hex?: string; sort: number; quantity: number; price: number; total: number }[];
};

/** Lines are saved as "Classic Crew · Black"; the group is just "Classic Crew" */
const parentName = (l: Line) => {
  const end = ` · ${l.colour_name}`;
  return l.colour_name && l.product_name.endsWith(end) ? l.product_name.slice(0, -end.length) : l.product_name;
};

/** The colours of one product together, by product id: two products with the same name stay apart. Only for showing; saved lines are not changed. */
export function groupItems(lines: Line[]): Group[] {
  const groups = new Map<string, Group>();
  lines.forEach((l, i) => {
    const key = l.product_id ?? `line-${i}`, g = groups.get(key), total = l.quantity * l.price_per_piece;
    const line = { colour: l.colour_name, hex: l.colour?.hex, sort: l.colour?.sort ?? 999, quantity: l.quantity, price: l.price_per_piece, total };
    if (!g) return void groups.set(key, { key, name: parentName(l), quantity: l.quantity, total, price: l.price_per_piece, lines: [line] });
    g.quantity += l.quantity;
    g.total += total;
    if (g.price !== l.price_per_piece) g.price = null;
    g.lines.push(line);
  });
  for (const g of groups.values()) g.lines.sort((a, b) => a.sort - b.sort);
  return [...groups.values()];
}

export const pairs = (n: number) => `${n} ${n === 1 ? "pair" : "pairs"}`;
/** "Black × 1, White × 2", or nothing when no colour was recorded */
export const coloursText = (g: Group) => g.lines.some((l) => l.colour) ? g.lines.map((l) => `${l.colour || "No colour"} × ${l.quantity}`).join(", ") : "";
/** The whole order on one line, for a courier, a spreadsheet or a search */
export const itemsText = (lines: Line[]) =>
  groupItems(lines).map((g) => { const c = coloursText(g); return `${g.quantity} × ${g.name}${c ? ` (${c})` : ""}`; }).join("; ");

// Pick & Drop API. Runs on the server only: the key and secret never reach the browser.
// Docs: https://pickndrop.apidog.io

export type Branch = { name: string; area: string[]; municipality: string; district: string };
export type PndDetails = { status: string; delivery_amount: number; cod_amount: number; status_logs: { timestamp: string; status: string }[]; raw: Record<string, unknown> };

/** Every status word in a Pick & Drop reply: the top status (often just "Open"), each entry of its
 *  history, and "delivered" when it has a delivery date. The database picks the furthest step. */
export function pndStatuses(d: PndDetails): string[] {
  const out = new Set<string>();
  const add = (v: unknown) => { if (typeof v === "string" && v.trim() && v.length < 120) out.add(v.trim()); };
  add(d.status);
  const walk = (v: unknown, depth = 0): void => {
    if (depth > 4 || v == null) return;
    if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (/status|state|event|title|remark|description|activity/i.test(k)) add(x);
      if (typeof x === "object") walk(x, depth + 1);
    }
  };
  for (const [k, v] of Object.entries(d.raw)) {
    if (/log|history|timeline|track|event|status/i.test(k)) { add(v); walk(v); }
  }
  if (typeof d.raw.delivered_date === "string" && /\d/.test(d.raw.delivered_date)) out.add("delivered");
  return [...out];
}

export function pndConfig() {
  // Trimmed, so a stray space, new line or end slash pasted into Vercel does no harm
  const base = process.env.PND_BASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.PND_API_KEY?.trim(), secret = process.env.PND_API_SECRET?.trim();
  if (!base || !key || !secret) return null;
  return { base, auth: `token ${key}:${secret}`, test: !/^https:\/\/(www\.)?pickndropnepal\.com$/.test(base) };
}

export class PndError extends Error {}

async function call(path: string, init: { method?: string; body?: unknown; whole?: boolean } = {}) {
  const c = pndConfig();
  if (!c) throw new PndError("Pick & Drop is not set up yet.");
  let res: Response;
  try {
    res = await fetch(c.base + path, {
      method: init.method ?? "GET",
      headers: { Authorization: c.auth, "Content-Type": "application/json", Accept: "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new PndError("Could not reach Pick & Drop. Check your connection, then try again.");
  }
  const json = await res.json().catch(() => null);
  // Replies come wrapped in "message" or "data" depending on the endpoint
  const body = json?.message && typeof json.message === "object" ? json.message : json?.data ?? json;
  if (res.status === 401 || res.status === 403) throw new PndError("Pick & Drop did not accept the API key. Check it in the app settings file.");
  if (!res.ok || body?.status !== "success") {
    let msg = typeof body?.message === "string" ? body.message : "";
    if (/no delivery rate found/i.test(msg)) msg = `No delivery rate found for the given branches.${c.test ? " The test server has prices for only some branches; your live account should have this one." : " Try a nearby branch, or check this branch in your Pick & Drop dashboard."}`;
    throw new PndError(msg ? `Pick & Drop says: ${msg}` : "Pick & Drop could not do that. Try again in a moment.");
  }
  return init.whole ? body : body.data;
}

let cache: { at: number; list: Branch[] } | null = null;

/** Every branch with its delivery areas. Kept for 12 hours. */
export async function pndBranches(): Promise<Branch[]> {
  if (cache && Date.now() - cache.at < 12 * 3600_000) return cache.list;
  const data = await call("/api/method/logi360.api.get_branches");
  const list = (data?.branches ?? []).filter((b: { status: string }) => b.status === "Active")
    .map((b: Branch) => ({ name: b.name, area: b.area ?? [], municipality: b.municipality ?? "", district: b.district ?? "" }))
    .sort((a: Branch, b: Branch) => a.name.localeCompare(b.name));
  cache = { at: Date.now(), list };
  return list;
}

/** Areas matching what was typed, as "AREA · BRANCH" */
export async function searchAreas(q: string, max = 12) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // Best first: the area starts with the word, then the area contains it, then only the branch matches
  const ranked: [number, string][] = [];
  for (const b of await pndBranches()) {
    for (const a of b.area.length ? b.area : [b.name]) {
      const label = `${a} · ${b.name}`, area = a.toLowerCase();
      if (!words.every((w) => label.toLowerCase().includes(w))) continue;
      ranked.push([area.startsWith(words[0]) ? 0 : words.every((w) => area.includes(w)) ? 1 : 2, label]);
    }
  }
  return ranked.sort((x, y) => x[0] - y[0] || x[1].localeCompare(y[1])).slice(0, max).map((x) => x[1]);
}

/** Checks a picked "AREA · BRANCH" against the real list */
export async function findArea(label: string) {
  const [area, branch] = label.split(" · ").map((s) => s.trim());
  if (!area || !branch) return null;
  const b = (await pndBranches()).find((x) => x.name === branch);
  if (!b) return null;
  const a = b.area.length ? b.area.find((x) => x === area) : area === b.name ? area : undefined;
  return a ? { branch: b.name, area: a } : null;
}

let pickup: { at: number; branch: string } | null = null;

/** Your pickup branch: PND_PICKUP_BRANCH if set, otherwise your first business address in Pick & Drop */
export async function pndPickupBranch() {
  if (process.env.PND_PICKUP_BRANCH) return process.env.PND_PICKUP_BRANCH;
  if (pickup && Date.now() - pickup.at < 12 * 3600_000) return pickup.branch;
  const data = await call("/api/method/logi360.api.get_vendor_address_info");
  const branch = data?.vendor_address_info?.address_info?.find((a: { child_branch?: string }) => a.child_branch)?.child_branch;
  if (!branch) throw new PndError("Add a pickup address in your Pick & Drop settings first.");
  pickup = { at: Date.now(), branch };
  return branch;
}

/** Pick & Drop's standard delivery charge from your pickup branch to this area, for a small parcel */
export async function pndRate(branch: string, area: string, weightKg = 1) {
  const q = new URLSearchParams({
    pickup_branch: await pndPickupBranch(), destination_branch: branch, location: area, city_area: area,
    package_width: "1", package_height: "1", package_length: "1", package_weight: String(Math.max(1, Math.ceil(weightKg))),
    size_uom: "cm", weight_uom: "kg",
  });
  // total_delivery_sum includes any surge price on top of the standard rate
  const r = await call(`/api/method/logi360.api.get_delivery_rate?${q}`, { whole: true });
  const amount = Math.round(Number(r?.total_delivery_sum ?? r?.data?.delivery_amount));
  if (!(amount >= 0)) throw new PndError("Pick & Drop did not give a delivery charge for this area.");
  return amount;
}

export async function pndDetails(ref: string): Promise<PndDetails | null> {
  const data = await call(`/api/method/logi360.api.get_order_details?order_id=${encodeURIComponent(ref)}`);
  const d = Array.isArray(data) ? data[0] : null;
  if (!d) return null;
  return { status: d.status, delivery_amount: Math.round(Number(d.delivery_amount) || 0), cod_amount: Math.round(Number(d.cod_amount) || 0), status_logs: Array.isArray(d.status_logs) ? d.status_logs : [], raw: d };
}

export type NewParcel = {
  reference: string; customerName: string; phone: string; branch: string; area: string; landmark: string;
  cod: number; description: string; weight: number; instruction: string;
};

/** Creates the parcel. If Pick & Drop already has this reference (a double tap or a lost reply), returns that one. */
export async function pndCreate(p: NewParcel): Promise<{ orderId: string; trackingUrl: string }> {
  try {
    const d = await call("/api/v2/method/logi360.api.create_order", {
      method: "POST",
      body: {
        vendorTrackingNumber: p.reference, customerName: p.customerName, primaryMobileNo: p.phone,
        destinationBranch: p.branch, destinationCityArea: p.area, landmark: p.landmark, codAmount: p.cod,
        orderDescription: p.description, weight: p.weight, instruction: p.instruction, ref: "Mythic Essentials",
      },
    });
    return { orderId: String(d.orderID), trackingUrl: String(d.tracking_url ?? "") };
  } catch (e) {
    const m = e instanceof PndError && /reference ID already exists for order ([\w-]+)/i.exec(e.message);
    if (!m) throw e;
    return { orderId: m[1], trackingUrl: "" };
  }
}

export async function pndCancel(orderId: string) {
  await call("/api/method/logi360.api.cancel_order", { method: "PUT", body: { orderID: orderId } });
}

/** Pick & Drop wants 10 digits, e.g. 98XXXXXXXX */
export function pndPhone(phone: string) {
  const d = phone.replace(/\D/g, "").replace(/^977(?=\d{10}$)/, "");
  return /^\d{10}$/.test(d) ? d : null;
}

const VALLEY = new Set(["kathmandu", "lalitpur", "bhaktapur", "kathmandu valley"]);

/** Inside Kathmandu Valley: the branch is in Kathmandu, Lalitpur or Bhaktapur district (or is named for the Valley) */
export function isValley(b: Branch) {
  return VALLEY.has(b.district.trim().toLowerCase()) || VALLEY.has(b.name.trim().toLowerCase());
}

const rates = new Map<string, { at: number; amount: number }>();

/** pndRate, remembered for 6 hours per area, so shoppers looking around don't call Pick & Drop every time */
export async function pndRateCached(branch: string, area: string) {
  const key = `${branch}|${area}`, hit = rates.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.amount;
  const amount = await pndRate(branch, area);
  rates.set(key, { at: Date.now(), amount });
  return amount;
}

/** A picked "AREA · BRANCH" with whether it is inside the Valley */
export async function findDelivery(label: string) {
  const a = await findArea(label);
  if (!a) return null;
  const b = (await pndBranches()).find((x) => x.name === a.branch)!;
  return { ...a, valley: isValley(b) };
}

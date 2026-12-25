"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { MIN_PASSWORD, RESET_COOKIE } from "@/lib/reset";
import { db } from "@/lib/supabase";
import { orderNo } from "@/lib/format";
import { pushReady, sendPush } from "@/lib/push";
import { findArea, pndCancel, pndConfig, pndCreate, pndDetails, PndError, pndPhone } from "@/lib/pnd";

export type Result = { error?: string; ok?: number };

class Invalid extends Error {}
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function whole(f: FormData, k: string, label: string) {
  const v = text(f, k).replace(/,/g, "");
  if (!/^\d{1,9}$/.test(v)) throw new Invalid(`${label}: enter whole rupees, for example 150`);
  return Number(v);
}

type Db = Awaited<ReturnType<typeof db>>;
type Reply = { error: { code?: string; message: string } | null };

/** Runs one change, turns failures into a message for the form, refreshes every page on success */
async function save(work: (d: Db) => PromiseLike<Reply>): Promise<Result> {
  try {
    const { error } = await work(await db());
    if (error) {
      // P0001 = messages written for you inside the database functions
      if (error.code === "P0001") return { error: error.message };
      console.error(error);
      return { error: "Could not save. Check the values and your connection, then try again." };
    }
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    console.error(e);
    return { error: "Could not save. Check your connection, then try again." };
  }
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

export async function signIn(_: Result, f: FormData): Promise<Result> {
  const { error } = await (await db()).auth.signInWithPassword({ email: text(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: error.status === 400 ? "Email or password is wrong." : "Could not sign in. Check your connection, then try again." };
  redirect("/app/dashboard");
}

/** Emails a link that lets the owner choose a new password. The reply never says whether the email has an account. */
export async function requestReset(_: Result, f: FormData): Promise<Result> {
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const { error } = await (await db()).auth.resetPasswordForEmail(text(f, "email"), { redirectTo: `${origin}/login/reset` });
  if (error?.status === 429) return { error: "Too many tries. Wait a few minutes, then try again." };
  if (error && (error.status ?? 500) >= 500) return { error: "Could not send the email. Check your connection, then try again." };
  return { ok: Date.now() };
}

export async function setPassword(_: Result, f: FormData): Promise<Result> {
  const jar = await cookies();
  if (!jar.has(RESET_COOKIE)) return { error: "This took too long. Ask for a new link, then try again." };
  const password = String(f.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  const { error } = await (await db()).auth.updateUser({ password });
  if (error) return { error: error.code === "same_password" ? "That is your current password. Choose a different one." : error.code === "weak_password" ? "That password is too easy to guess. Try a longer one." : "Could not save the password. Ask for a new link, then try again." };
  jar.delete(RESET_COOKIE);
  redirect("/app/dashboard");
}

export async function signOut() {
  await (await db()).auth.signOut();
  redirect("/login");
}

export async function createOrder(_: Result, f: FormData): Promise<Result> {
  const id = text(f, "id");
  const r = await save((d) => {
    if (!text(f, "customer_name")) throw new Invalid("Enter the customer's name");
    return d.rpc("create_order_by_colour", {
      p_id: id, p_customer_name: text(f, "customer_name"), p_phone: text(f, "phone"), p_address: text(f, "address"),
      p_delivery_charge: whole(f, "delivery_charge", "Delivery charge"), p_delivery_payer: text(f, "delivery_payer"),
      p_payment_type: text(f, "payment_type"), p_packaging_cost: 0, // packaging counts from what you buy, in Expenses
      p_notes: text(f, "notes"), p_items: JSON.parse(text(f, "items") || "[]"),
      p_discount: text(f, "discount") ? whole(f, "discount", "Discount") : 0,
    }).then((r): Reply => r.error?.code === "PGRST202" // the function is missing
      ? { error: { code: "P0001", message: "Your database needs one update first: run supabase/migrations/0023_order_colours.sql in Supabase, then try again. Nothing was saved." } } : r);
  });
  if (r.error) return r;
  // Remember the Pick & Drop area, so sending the parcel later needs no retyping
  if (text(f, "area")) {
    const area = await findArea(text(f, "area")).catch(() => null);
    if (area) await (await db()).from("orders").update({ pnd_branch: area.branch, pnd_area: area.area }).eq("id", id);
  }
  redirect(`/app/orders/${id}`);
}

export async function advanceOrder(_: Result, f: FormData) {
  return save((d) => d.rpc("advance_order", { p_order: text(f, "order"), p_from: text(f, "from") }));
}

export async function undoStep(_: Result, f: FormData) {
  return save((d) => d.rpc("undo_last_step", { p_order: text(f, "order"), p_from: text(f, "from") }));
}

export async function closeOrder(_: Result, f: FormData) {
  // A parcel already sent to Pick & Drop is cancelled there first
  if (text(f, "to") === "cancelled") {
    const { data: parcel } = await (await db()).from("pnd_shipments").select("pnd_order_id, reference").eq("order_id", text(f, "order")).maybeSingle();
    if (parcel) {
      try {
        await pndCancel(parcel.pnd_order_id);
      } catch (e) {
        const now = await pndDetails(parcel.reference).catch(() => null);
        if (!/cancel/i.test(now?.status ?? "")) {
          return { error: `${e instanceof PndError ? e.message : "Pick & Drop did not cancel the parcel."} Cancel ${parcel.pnd_order_id} in your Pick & Drop dashboard, then try again.` };
        }
      }
    }
  }
  return save((d) => d.rpc("close_order", {
    p_order: text(f, "order"), p_to: text(f, "to"), p_refund: f.has("refund") ? whole(f, "refund", "Refund") : 0,
  }));
}

export async function editContact(_: Result, f: FormData) {
  return save((d) => {
    if (!text(f, "customer_name")) throw new Invalid("Enter the customer's name");
    return d.from("orders").update({
      customer_name: text(f, "customer_name"), phone: text(f, "phone"), address: text(f, "address"), notes: text(f, "notes"),
    }).eq("id", text(f, "order"));
  });
}

export async function createWithdrawal(_: Result, f: FormData) {
  return save((d) => d.rpc("create_withdrawal", {
    p_id: text(f, "id"), p_amount: whole(f, "amount", "Amount"), p_fee: whole(f, "fee", "Fee"),
    p_date: text(f, "date"), p_note: text(f, "note"), p_orders: f.getAll("orders").map(String),
  }));
}

export async function voidWithdrawal(_: Result, f: FormData) {
  return save((d) => d.rpc("void_withdrawal", { p_id: text(f, "withdrawal") }));
}

export async function createExpense(_: Result, f: FormData) {
  return save((d) => {
    const amount = whole(f, "amount", "Amount");
    if (!amount) throw new Invalid("Enter an amount above 0");
    return d.rpc("create_expense", { p_id: text(f, "id"), p_date: text(f, "date"), p_category: text(f, "category"), p_amount: amount, p_note: text(f, "note") });
  });
}

export async function voidExpense(_: Result, f: FormData) {
  return save((d) => d.rpc("void_expense", { p_id: text(f, "expense") }));
}

export async function saveProduct(_: Result, f: FormData) {
  let added: string | undefined;
  const r = await save(async (d) => {
    const row = {
      name: text(f, "name"),
      cost_per_piece: whole(f, "cost_per_piece", "Cost price per piece"), price_per_piece: whole(f, "price_per_piece", "Selling price per piece"),
      active: f.get("active") === "on",
    };
    if (!row.name) throw new Invalid("Enter a product name");
    const id = text(f, "product");
    if (id) return d.from("products").update(row).eq("id", id);
    const made = await d.from("products").insert(row).select("id").single();
    added = made.data?.id;
    return made;
  });
  // A new product opens on its own page, ready for photos, colours and stock
  if (r.ok && added) redirect(`/app/products/${added}`);
  return r;
}

// ---------------------------------------------------------------- products on the website

const CATEGORIES = ["ladies", "men", "kids", "unisex"];
const TAGS = ["best_seller", "new"];

export async function saveProductShop(_: Result, f: FormData) {
  return save((d) => {
    const category = text(f, "category"), tag = text(f, "tag");
    if (!CATEGORIES.includes(category)) throw new Invalid("Pick who it is for");
    if (tag && !TAGS.includes(tag)) throw new Invalid("Pick a label");
    const description = text(f, "description");
    if (description.length > 2000) throw new Invalid("Keep the description under 2,000 letters");
    const sort = text(f, "sort") ? whole(f, "sort", "Place on the page") : 0;
    return d.from("products").update({ description, category, tag: tag || null, sort }).eq("id", text(f, "product"));
  });
}

export async function setOnWebsite(_: Result, f: FormData) {
  return save((d) => d.from("products").update({ on_website: text(f, "on") === "1" }).eq("id", text(f, "product")));
}

function colourFields(f: FormData) {
  const name = text(f, "name"), hex = text(f, "hex").toLowerCase();
  if (!name) throw new Invalid("Enter a colour name, for example Pink");
  if (name.length > 40) throw new Invalid("Keep the colour name short");
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Invalid("Pick the colour from the colour box");
  // Without a stock box in the form, the count stays as it is
  return { name, hex, ...(f.has("stock") && { stock: whole(f, "stock", "Pairs in stock") }) };
}

export async function addColour(_: Result, f: FormData) {
  return save(async (d) => {
    const row = colourFields(f), product_id = text(f, "product");
    const { count } = await d.from("product_colours").select("id", { count: "exact", head: true }).eq("product_id", product_id);
    const r = await d.from("product_colours").insert({ ...row, product_id, sort: count ?? 0 });
    return r.error?.code === "23505" ? { error: { code: "P0001", message: `${row.name} is already on this product` } } : r;
  });
}

export async function saveColour(_: Result, f: FormData) {
  return save(async (d) => {
    const r = await d.from("product_colours").update(colourFields(f)).eq("id", text(f, "colour"));
    return r.error?.code === "23505" ? { error: { code: "P0001", message: "Another colour already has that name" } } : r;
  });
}

/** Counts for every colour of a product at once. Only changed ones are written, and never over an order that came in meanwhile. */
export async function saveStock(_: Result, f: FormData) {
  return save(async (d) => {
    const changed = [...f.keys()].filter((k) => k.startsWith("stock-")).map((k) => k.slice(6))
      .map((id) => ({ id, was: Number(text(f, `was-${id}`)), now: whole(f, `stock-${id}`, "Pairs in stock") })).filter((c) => c.now !== c.was);
    if (!changed.length) return { error: null };
    const clash = (name = "A colour") => ({ error: { code: "P0001", message: `${name}: the stock changed while this page was open. Reload the page, then count again.` } });
    const held = await d.from("product_colours").select("id, name, stock").in("id", changed.map((c) => c.id));
    if (held.error) return held;
    for (const c of changed) { const h = held.data.find((x) => x.id === c.id); if (h?.stock !== c.was) return clash(h?.name); }
    for (const c of changed) {
      const r = await d.from("product_colours").update({ stock: c.now }).eq("id", c.id).eq("stock", c.was).select("id");
      if (r.error) return r;
      if (!r.data.length) return clash(held.data.find((x) => x.id === c.id)?.name);
    }
    return { error: null };
  });
}
export async function removeColour(_: Result, f: FormData) {
  return save(async (d) => {
    const r = await d.from("product_colours").delete().eq("id", text(f, "colour")).select("photo");
    if (!r.error) await dropUnused(d, [r.data?.[0]?.photo]);
    return r;
  });
}

const PHOTO_TYPES = ["image/webp", "image/jpeg", "image/png"];

/** Deletes shop photos that nothing points at any more: a colour can share a photo with its product */
async function dropUnused(d: Db, paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  if (!list.length) return;
  const [prod, col, slide, biz] = await Promise.all([
    d.from("products").select("photos").overlaps("photos", list),
    d.from("product_colours").select("photo").in("photo", list),
    d.from("hero_slides").select("photo").in("photo", list),
    d.from("businesses").select("hero_image").in("hero_image", list),
  ]);
  if (prod.error || col.error || slide.error || biz.error) return; // when unsure, keep the file
  const used = new Set<string>([
    ...(prod.data ?? []).flatMap((r: { photos: string[] }) => r.photos),
    ...(col.data ?? []).map((r: { photo: string }) => r.photo),
    ...(slide.data ?? []).map((r: { photo: string }) => r.photo),
    ...(biz.data ?? []).map((r: { hero_image: string }) => r.hero_image),
  ]);
  const gone = list.filter((p) => !used.has(p));
  if (gone.length) await d.storage.from("shop").remove(gone);
}

/** Checks an uploaded photo and returns it with its file ending */
function photoFile(f: FormData) {
  const file = f.get("photo");
  if (!(file instanceof File) || !file.size) throw new Invalid("Pick a photo");
  if (!PHOTO_TYPES.includes(file.type)) throw new Invalid("Use a JPG, PNG or WebP photo");
  if (file.size > 5 * 1024 * 1024) throw new Invalid("That photo is too large. Try another one");
  return { file, ext: file.type === "image/webp" ? "webp" : file.type === "image/png" ? "png" : "jpg" };
}

/** Sets the photo customers see when they pick this colour: a new upload, one of the product’s photos (pick), or none (do=remove) */
export async function colourPhoto(_: Result, f: FormData) {
  return save(async (d) => {
    const id = text(f, "colour"), pick = text(f, "pick");
    const { data: c, error } = await d.from("product_colours").select("business_id, product_id, photo").eq("id", id).single();
    if (error || !c) return { error: error ?? { message: "Colour not found" } };
    let path: string | null = null, uploaded = false;
    if (pick) {
      const [p, others] = await Promise.all([
        d.from("products").select("photos").eq("id", c.product_id).single(),
        d.from("product_colours").select("photo").eq("product_id", c.product_id).eq("photo", pick).limit(1),
      ]);
      if (!p.data?.photos.includes(pick) && !others.data?.length) throw new Invalid("That photo is gone. Reload the page");
      path = pick;
    } else if (text(f, "do") !== "remove") {
      uploaded = true;
      const { file, ext } = photoFile(f);
      path = `${c.business_id}/${c.product_id}/colour-${crypto.randomUUID()}.${ext}`;
      const up = await d.storage.from("shop").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (up.error) { console.error(up.error); throw new Invalid("Could not upload the photo. Check your connection, then try again."); }
    }
    if (path === c.photo) return { error: null };
    const r = await d.from("product_colours").update({ photo: path }).eq("id", id);
    if (r.error && uploaded && path) await d.storage.from("shop").remove([path]);
    if (!r.error) await dropUnused(d, [c.photo]);
    return r;
  });
}

/** Adds one photo (already made small in the browser) to the end of a product's photos */
export async function uploadPhoto(_: Result, f: FormData) {
  return save(async (d) => {
    const id = text(f, "product"), { file, ext } = photoFile(f);
    const { data: p, error } = await d.from("products").select("business_id, photos").eq("id", id).single();
    if (error || !p) return { error: error ?? { message: "Product not found" } };
    if (p.photos.length >= 8) throw new Invalid("A product can have 8 photos. Remove one first");
    const path = `${p.business_id}/${id}/${crypto.randomUUID()}.${ext}`;
    const up = await d.storage.from("shop").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (up.error) { console.error(up.error); throw new Invalid("Could not upload the photo. Check your connection, then try again."); }
    const r = await d.from("products").update({ photos: [...p.photos, path] }).eq("id", id);
    if (r.error) await d.storage.from("shop").remove([path]);
    return r;
  });
}

/** Removes a photo, or moves it to the front so it becomes the card photo */
export async function editPhoto(_: Result, f: FormData) {
  return save(async (d) => {
    const id = text(f, "product"), path = text(f, "path"), cover = text(f, "do") === "cover";
    const { data: p, error } = await d.from("products").select("photos").eq("id", id).single();
    if (error || !p) return { error: error ?? { message: "Product not found" } };
    if (!p.photos.includes(path)) throw new Invalid("That photo is already gone. Refresh the page");
    const rest = p.photos.filter((x: string) => x !== path);
    const r = await d.from("products").update({ photos: cover ? [path, ...rest] : rest }).eq("id", id);
    if (!r.error && !cover) await dropUnused(d, [path]);
    return r;
  });
}

// ---------------------------------------------------------------- the shop's front page

async function uploadShopPhoto(d: Db, f: FormData, folder: string) {
  const { file, ext } = photoFile(f);
  const { data: b } = await d.rpc("current_business_id");
  if (!b) throw new Invalid("Please sign in again");
  const path = `${b}/${folder}/${crypto.randomUUID()}.${ext}`;
  const up = await d.storage.from("shop").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (up.error) { console.error(up.error); throw new Invalid("Could not upload the photo. Check your connection, then try again."); }
  return path;
}

/** A new slide starts from its photo; the words are added after */
export async function addSlide(_: Result, f: FormData) {
  return save(async (d) => {
    const path = await uploadShopPhoto(d, f, "hero");
    const { count } = await d.from("hero_slides").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= 4) { await d.storage.from("shop").remove([path]); throw new Invalid("The slideshow holds 4 slides. Remove one first"); }
    const r = await d.from("hero_slides").insert({ photo: path, sort: count ?? 0, button: "Shop socks", link: "/shop" });
    if (r.error) await d.storage.from("shop").remove([path]);
    return r;
  });
}

export async function slidePhoto(_: Result, f: FormData) {
  return save(async (d) => {
    const id = text(f, "slide");
    const { data: s, error } = await d.from("hero_slides").select("photo").eq("id", id).single();
    if (error || !s) return { error: error ?? { message: "Slide not found" } };
    const path = await uploadShopPhoto(d, f, "hero");
    const r = await d.from("hero_slides").update({ photo: path }).eq("id", id);
    await d.storage.from("shop").remove([r.error ? path : s.photo]);
    return r;
  });
}

export async function saveSlide(_: Result, f: FormData) {
  return save((d) => {
    const headline = text(f, "headline"), line = text(f, "line"), button = text(f, "button"), link = text(f, "link") || "/";
    if (!headline) throw new Invalid("Write a headline");
    if (headline.length > 80) throw new Invalid("Keep the headline under 80 letters");
    if (line.length > 160) throw new Invalid("Keep the line under 160 letters");
    if (button.length > 30) throw new Invalid("Keep the button words short");
    if (!/^\/[a-zA-Z0-9/_\-?=&#.]*$/.test(link)) throw new Invalid("Pick where the button goes");
    const sort = text(f, "sort") ? whole(f, "sort", "Place") : 0;
    return d.from("hero_slides").update({ headline, line, button, link, sort }).eq("id", text(f, "slide"));
  });
}

export async function removeSlide(_: Result, f: FormData) {
  return save(async (d) => {
    const r = await d.from("hero_slides").delete().eq("id", text(f, "slide")).select("photo");
    const photo = r.data?.[0]?.photo;
    if (!r.error && photo) await d.storage.from("shop").remove([photo]);
    return r;
  });
}

// ---------------------------------------------------------------- discount codes, reviews, website extras

export async function addCode(_: Result, f: FormData) {
  return save(async (d) => {
    const code = text(f, "code").toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Invalid("Use 3 to 20 letters or numbers, like WINTER50");
    const kind = text(f, "kind") === "percent" ? "percent" : "amount";
    const value = whole(f, "value", kind === "percent" ? "Percent off" : "Rupees off");
    if (value < 1) throw new Invalid("Enter how much it takes off");
    if (kind === "percent" && value > 90) throw new Invalid("A percent code can take off at most 90%");
    const min_order = text(f, "min_order") ? whole(f, "min_order", "Minimum order") : 0;
    const max_uses = text(f, "max_uses") ? whole(f, "max_uses", "Times it can be used") || null : null;
    const ends_on = /^\d{4}-\d{2}-\d{2}$/.test(text(f, "ends_on")) ? text(f, "ends_on") : null;
    const r = await d.from("discount_codes").insert({ code, kind, value, min_order, max_uses, ends_on });
    return r.error?.code === "23505" ? { error: { code: "P0001", message: `${code} already exists` } } : r;
  });
}

export async function toggleCode(_: Result, f: FormData) {
  return save((d) => d.from("discount_codes").update({ active: text(f, "active") === "1" }).eq("id", text(f, "code")));
}

export async function showCode(_: Result, f: FormData) {
  return save((d) => d.from("discount_codes").update({ on_website: text(f, "show") === "1" }).eq("id", text(f, "code")));
}

export async function removeCode(_: Result, f: FormData) {
  return save((d) => d.from("discount_codes").delete().eq("id", text(f, "code")));
}

export async function decideReview(_: Result, f: FormData) {
  return save(async (d) => {
    const id = text(f, "review"), status = text(f, "status");
    if (status === "delete") {
      const r = await d.from("reviews").delete().eq("id", id).select("photo, photos");
      const row = r.data?.[0] as { photo: string | null; photos: string[] | null } | undefined;
      const files = [...new Set([...(row?.photos ?? []), ...(row?.photo ? [row.photo] : [])])];
      if (!r.error && files.length) await d.storage.from("shop").remove(files);
      return r;
    }
    if (!["approved", "hidden", "pending"].includes(status)) throw new Invalid("Pick show or hide");
    return d.from("reviews").update({ status }).eq("id", id);
  });
}

export async function saveExtras(_: Result, f: FormData) {
  return save((d) => {
    let url = text(f, "messenger_url");
    if (url && !/^https?:\/\//.test(url)) url = `https://${url}`;
    url = url.replace(/^http:\/\//, "https://");
    if (url && !/^https:\/\/(m\.me|ig\.me|(www\.)?facebook\.com|(www\.)?instagram\.com)\/[A-Za-z0-9._/?=&-]+$/.test(url))
      throw new Invalid("Paste your m.me, Facebook or Instagram link, like https://m.me/mythicfashion");
    return d.from("businesses").update({ messenger_url: url, snow_on: f.get("snow_on") === "on" }).eq("id", text(f, "business"));
  });
}

/** The grand photo across the top of the shop: set a new one, or with do=remove go back to the stand-in */
export async function heroPhoto(_: Result, f: FormData) {
  return save(async (d) => {
    const id = text(f, "business");
    const { data: b, error } = await d.from("businesses").select("hero_image").eq("id", id).single();
    if (error || !b) return { error: error ?? { message: "Shop not found" } };
    const path = text(f, "do") === "remove" ? null : await uploadShopPhoto(d, f, "hero");
    const r = await d.from("businesses").update({ hero_image: path }).eq("id", id);
    if (r.error && path) await d.storage.from("shop").remove([path]);
    if (!r.error && b.hero_image) await d.storage.from("shop").remove([b.hero_image]);
    return r;
  });
}

export async function saveIntro(_: Result, f: FormData) {
  return save((d) => {
    const intro_headline = text(f, "intro_headline"), intro_line = text(f, "intro_line");
    if (intro_headline.length > 80) throw new Invalid("Keep the headline under 80 letters");
    if (intro_line.length > 160) throw new Invalid("Keep the line under 160 letters");
    return d.from("businesses").update({ intro_headline, intro_line }).eq("id", text(f, "business"));
  });
}

export async function saveFreeDelivery(_: Result, f: FormData) {
  return save((d) => d.from("businesses").update({ free_delivery_min: whole(f, "free_delivery_min", "Free delivery from") }).eq("id", text(f, "business")));
}

export async function saveShop(_: Result, f: FormData) {
  return save((d) => {
    if (!text(f, "name")) throw new Invalid("Enter your shop name");
    return d.from("businesses").update({ name: text(f, "name"), phone: text(f, "phone"), address: text(f, "address") }).eq("id", text(f, "business"));
  });
}

export async function setBalance(_: Result, f: FormData) {
  return save((d) => d.rpc("set_balance", { p_account: text(f, "account"), p_balance: whole(f, "balance", "Balance"), p_note: text(f, "note") }));
}

function decimal(f: FormData, k: string, label: string, example: string) {
  const v = text(f, k).replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(v) || Number(v) <= 0) throw new Invalid(`${label}: enter a number like ${example}`);
  return Number(v);
}

export async function logTopup(_: Result, f: FormData) {
  return save((d) => d.rpc("log_ad_topup", {
    p_id: text(f, "id"), p_date: text(f, "date"), p_platform: text(f, "platform"),
    p_usd_cents: Math.round(decimal(f, "usd", "Dollars loaded", "10") * 100), p_rate: decimal(f, "rate", "Exchange rate", "147.90"),
    p_extra: text(f, "extra") ? whole(f, "extra", "Bank charge") : 0, p_note: text(f, "note"),
  }));
}

/** Books the parcel in Pick & Drop, then saves its code on the order */
export async function sendToPnd(_: Result, f: FormData): Promise<Result> {
  const c = pndConfig();
  if (!c) return { error: "Pick & Drop is not set up yet." };
  const id = text(f, "order");
  const { data: o } = await (await db()).from("orders")
    .select("id, order_no, customer_name, phone, payment_type, bill_total, state").eq("id", id).maybeSingle();
  if (!o) return { error: "Order not found" };
  if (!["processing", "packed", "delivery_processed"].includes(o.state)) return { error: "Only an order that has not been picked up can be sent." };
  const phone = pndPhone(o.phone);
  if (!phone) return { error: "Pick & Drop needs a 10-digit phone number, like 98XXXXXXXX. Fix it in Edit contact details first." };
  const area = await findArea(text(f, "area")).catch(() => null);
  if (!area) return { error: "Pick a delivery area from the list." };
  const weight = Number(text(f, "weight"));
  if (!(weight > 0 && weight <= 50)) return { error: "Weight: enter kilograms, for example 0.5" };
  const description = text(f, "description");
  if (!description) return { error: "Describe what is in the parcel." };

  // The shared test server is used by other shops too, so test references get a short suffix
  const reference = orderNo(o.order_no) + (c.test ? `-${o.id.slice(0, 4)}` : "");
  const cod = o.payment_type === "cod" ? o.bill_total : 0;
  let sent;
  try {
    sent = await pndCreate({
      reference, customerName: o.customer_name, phone, branch: area.branch, area: area.area,
      landmark: text(f, "landmark"), cod, description, weight, instruction: text(f, "instruction"),
    });
  } catch (e) {
    if (e instanceof PndError) return { error: e.message };
    console.error(e);
    return { error: "Could not send to Pick & Drop. Try again." };
  }
  return save((d) => d.rpc("record_pnd_shipment", {
    p_order: o.id, p_pnd_order_id: sent.orderId, p_reference: reference, p_tracking_url: sent.trackingUrl,
    p_branch: area.branch, p_area: area.area, p_cod_amount: cod, p_test: c.test,
  }));
}

/** Drops a parcel booked on the test server, so the order can be sent to the live Pick & Drop */
export async function forgetTestParcel(_: Result, f: FormData): Promise<Result> {
  const c = pndConfig();
  if (!c || c.test) return { error: "Pick & Drop is still on the test server. Add your live API key first, then try again." };
  return save((d) => d.rpc("forget_test_shipment", { p_order: text(f, "order") }));
}

/** Deletes an order for good, with its money entries. From the order page it then goes back to the list. */
export async function deleteOrder(_: Result, f: FormData): Promise<Result> {
  const r = await save((d) => d.rpc("delete_order", { p_order: text(f, "order") }));
  if (r.ok && f.get("back")) redirect("/app/orders");
  return r;
}

/** Saves this phone for notifications */
export async function savePush(sub: { endpoint: string; p256dh: string; auth: string }): Promise<Result> {
  return save((d) => d.rpc("save_push_subscription", { p_endpoint: sub.endpoint, p_p256dh: sub.p256dh, p_auth: sub.auth }));
}

/** Stops notifications on this phone */
export async function removePush(endpoint: string): Promise<Result> {
  return save((d) => d.from("push_subscriptions").delete().eq("endpoint", endpoint));
}

/** Sends a test notification to every phone you turned them on for */
export async function testPush(): Promise<Result> {
  const d = await db();
  const { data: subs } = await d.from("push_subscriptions").select("endpoint, p256dh, auth");
  if (!pushReady()) return { error: "Notifications are not set up yet: add the two VAPID keys in Vercel." };
  const sent = await sendPush(subs ?? [], { title: "Notifications are on", body: "You'll get a message here when Pick & Drop delivers an order.", url: "/app/dashboard", tag: "test" },
    (endpoint) => d.from("push_subscriptions").delete().eq("endpoint", endpoint).then());
  return sent ? { ok: Date.now() } : { error: "No phone received it. Turn notifications on again on this phone." };
}

import type { Line } from "./group-items";
import type { ProductCategory, ProductTag } from "./shop";

export const STATES = ["processing", "packed", "delivery_processed", "picked_up", "delivered", "completed",
  "settled", "cancelled", "returned"] as const;
export type OrderState = (typeof STATES)[number];

export const STATE_LABEL: Record<OrderState, string> = {
  processing: "Processing", packed: "Packed", delivery_processed: "Delivery Processed", picked_up: "Picked Up",
  delivered: "Delivered", completed: "Delivered", // completed: old step, now part of Delivered
  settled: "Settled", cancelled: "Cancelled", returned: "Returned",
};

const NEXT: Partial<Record<OrderState, OrderState>> = {
  processing: "packed", packed: "delivery_processed", delivery_processed: "picked_up", picked_up: "delivered",
};
export const nextState = (s: OrderState) => NEXT[s];

export type Order = {
  id: string; order_no: number; customer_name: string; phone: string; address: string; notes: string;
  delivery_charge: number; delivery_payer: "customer" | "me"; payment_type: "prepaid" | "cod"; packaging_cost: number;
  state: OrderState; items_total: number; discount: number; bill_total: number; refund_amount: number;
  delivered_at: string | null; closed_at: string | null; created_at: string;
  items: { name: string; price: number; quantity: number }[];
  /** With product and colour, when selected through WITH_LINES */
  lines: Line[];
  pieces: number; covered: number; remaining: number; fee_share: number;
  revenue: number; product_cost: number; delivery_cost: number; packaging: number; profit: number;
};
export type Product = {
  id: string; name: string; cost_per_piece: number; price_per_piece: number; active: boolean; pieces_sold: number;
  description: string; category: ProductCategory; tag: ProductTag | null;
  on_website: boolean; sort: number; photos: string[];
};
export type Colour = { id: string; product_id: string; name: string; hex: string; stock: number; sort: number; photo: string | null };
export type Business = { id: string; name: string; phone: string; address: string; pnd_webhook_key: string };
export type Account = "my_bank" | "pd_pending" | "pd_available";

export const CATEGORY_LABEL = {
  ads: "Ads", packaging: "Packaging", delivery: "Delivery", withdrawal_fee: "Withdrawal fee",
  stock_purchase: "Stock purchase", other: "Other",
} as const;
export type Category = keyof typeof CATEGORY_LABEL;
/** Already counted inside each order, so these only move the bank balance */
export const NOT_IN_PROFIT: Category[] = ["packaging", "stock_purchase"];

export type Totals = {
  revenue: number; product_cost: number; delivery_cost: number; packaging: number; fees: number; ads: number; other: number;
  net_profit: number; delivered: number; returned: number; pieces: number;
};
export type StateCount = { state: OrderState; count: number; total: number };

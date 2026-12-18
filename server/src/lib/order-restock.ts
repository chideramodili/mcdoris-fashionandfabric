import type { Types } from "mongoose";
import { connectDb } from "./db";
import { ApiError } from "./errors";
import { restockStock } from "./stock";
import { checkStockLevels } from "./stock-alerts";
import { enqueuePushes, flushPushes } from "./clover-inventory/push";
import { Order } from "../models/Order";

export type RestockItem = { product: string; variantId: string | null; quantity: number };

const key = (product: unknown, variantId: unknown) => `${String(product)}:${variantId ? String(variantId) : ""}`;
const round = (n: number) => Math.round(n * 1000) / 1000;

type Doc = { reservation: { holds: { product: Types.ObjectId; variantId?: Types.ObjectId; quantity: number }[] }; restocked?: { product: Types.ObjectId; variantId?: Types.ObjectId; quantity: number }[] };

/** What can still be put back: what the order took, minus what was already returned to the shelf. */
export function remainingHolds(order: Doc): RestockItem[] {
  const back = new Map<string, number>();
  for (const r of order.restocked ?? []) back.set(key(r.product, r.variantId), round((back.get(key(r.product, r.variantId)) ?? 0) + r.quantity));
  return order.reservation.holds.map((h) => ({
    product: String(h.product),
    variantId: h.variantId ? String(h.variantId) : null,
    quantity: Math.max(0, round(h.quantity - (back.get(key(h.product, h.variantId)) ?? 0))),
  }));
}

/**
 * Puts goods back into stock for an order: "all" = everything not yet returned, or a list of items.
 * An item can never be put back more than the order took, in total, so repeating a request cannot inflate stock.
 */
export async function restockOrder(orderId: Types.ObjectId | string, requested: "all" | RestockItem[]): Promise<RestockItem[]> {
  await connectDb();
  for (let attempt = 0; attempt < 3; attempt++) {
    const order = await Order.findById(orderId);
    if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
    const remaining = remainingHolds(order);
    let items: RestockItem[];
    if (requested === "all") {
      items = remaining.filter((r) => r.quantity > 0);
    } else {
      const left = new Map(remaining.map((r) => [key(r.product, r.variantId), r]));
      const asked = new Map<string, RestockItem>();
      for (const it of requested) {
        const k = key(it.product, it.variantId);
        const prev = asked.get(k);
        asked.set(k, { ...it, quantity: round((prev?.quantity ?? 0) + it.quantity) });
      }
      items = [];
      for (const [k, it] of asked) {
        const r = left.get(k);
        if (!r) throw new ApiError(422, "VALIDATION_ERROR", "One of those items is not in this order.", { items: "Not in this order" });
        if (it.quantity > r.quantity) throw new ApiError(422, "VALIDATION_ERROR", r.quantity === 0 ? "That item was already put back in stock." : `Only ${r.quantity} can still be put back for that item.`, { items: "Too many" });
        items.push({ product: r.product, variantId: r.variantId, quantity: it.quantity });
      }
    }
    if (!items.length) return [];
    // The restockVersion match makes two staff members (or a double click) unable to put the same goods back twice.
    const done = await Order.updateOne(
      { _id: order._id, restockVersion: order.restockVersion ?? 0 },
      { $push: { restocked: { $each: items.map((i) => ({ product: i.product, variantId: i.variantId ?? undefined, quantity: i.quantity })) } }, $inc: { restockVersion: 1 } },
    );
    if (done.modifiedCount === 1) {
      await restockStock(items);
      await enqueuePushes(items.filter((i) => !i.variantId).map((i) => ({ product: i.product, delta: i.quantity })), `restock:${order._id}:${(order.restockVersion ?? 0) + 1}`)
        .then(() => flushPushes())
        .catch((e) => console.error("Could not queue the Clover stock update:", e));
      await checkStockLevels(items.map((i) => i.product), { notify: false }).catch((e) => console.error("Stock check failed:", e));
      return items;
    }
  }
  throw new ApiError(409, "CONFLICT", "This order was just changed. Reload and try again.");
}

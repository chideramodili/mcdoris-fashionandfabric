import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Types } from "mongoose";
import { connectDb } from "./db";
import { commitStock, releaseStock, reserveStock } from "./stock";
import { Cart } from "../models/Cart";
import { checkStockLevels } from "./stock-alerts";
import { enqueuePushes, flushPushes } from "./clover-inventory/push";
import { notifyOrderPaid } from "./notifications";
import { awardPoints, releaseDiscounts } from "./discounts";
import { Order, type IOrder } from "../models/Order";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export function newStatusToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: sha256(token) };
}

export function tokenMatches(order: Pick<IOrder, "statusTokenHash">, token: string): boolean {
  const a = Buffer.from(sha256(token));
  const b = Buffer.from(order.statusTokenHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Payment confirmed. Safe to call twice (Clover may deliver the same webhook more than once): only the first
 * call changes anything. Returns true if this call is the one that confirmed the order.
 */
export async function markPaid(orderId: Types.ObjectId | string, info: { paymentId?: string; amountCents: number }): Promise<boolean> {
  await connectDb();
  const now = new Date();
  const prev = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $in: ["pending", "failed"] } },
    {
      $set: {
        paymentStatus: "paid",
        orderStatus: "confirmed",
        "payment.paymentId": info.paymentId,
        "payment.paidAt": now,
        "payment.amountCents": info.amountCents,
        "reservation.state": "committed",
      },
      $push: { history: { at: now, text: "Payment received" } },
    },
    { new: false },
  );
  if (!prev) return false;

  const holds = prev.reservation.holds.map((h) => ({ product: h.product, variantId: h.variantId ?? null, quantity: h.quantity }));
  let committed = false;
  if (prev.reservation.state === "released") {
    // The customer paid after the hold had expired. Try to take the stock again; if it is gone, flag it for a person.
    try {
      await reserveStock(holds);
      await commitStock(holds);
      committed = true;
    } catch {
      await Order.updateOne(
        { _id: prev._id },
        { $addToSet: { flags: "stock_conflict" }, $push: { history: { at: new Date(), text: "Paid after the stock hold expired and some items are no longer in stock. Please contact the customer." } } },
      );
    }
  } else {
    await commitStock(holds);
    committed = true;
  }
  if (committed) {
    // Clover keeps the master count, so the units sold online are taken off there too (queued, so a Clover outage loses nothing).
    await enqueuePushes(holds.filter((h) => !h.variantId).map((h) => ({ product: h.product, delta: -h.quantity })), `order:${prev.number}`)
      .then(() => flushPushes())
      .catch((err) => console.error("Could not queue the Clover stock update:", err));
  }
  await checkStockLevels(holds.map((h) => h.product)).catch((err) => console.error("Stock check failed:", err));
  if (prev.cart) await Cart.deleteOne({ _id: prev.cart });
  await awardPoints(prev).catch((err) => console.error("Could not award points:", err));

  // Emails go out once, by whoever confirmed the order. They can fail without affecting the order.
  try {
    const fresh = await Order.findById(prev._id);
    if (fresh) await notifyOrderPaid(fresh);
  } catch (err) {
    console.error("Order emails failed:", err);
  }
  return true;
}

/** Releases an unpaid order's held stock (used by the clean-up job). Safe to call twice. */
export async function expireUnpaid(orderId: Types.ObjectId | string): Promise<boolean> {
  await connectDb();
  const prev = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: "pending", "reservation.state": "held" },
    { $set: { paymentStatus: "failed", orderStatus: "cancelled", "reservation.state": "released" }, $push: { history: { at: new Date(), text: "Payment not completed in time. Order cancelled and stock released." } } },
    { new: false },
  );
  if (!prev) return false;
  await releaseDiscounts(prev._id);
  await releaseStock(prev.reservation.holds.map((h) => ({ product: h.product, variantId: h.variantId ?? null, quantity: h.quantity })));
  return true;
}

export async function addHistory(orderId: Types.ObjectId | string, text: string, flag?: string): Promise<void> {
  await connectDb();
  await Order.updateOne({ _id: orderId }, { $push: { history: { at: new Date(), text } }, ...(flag ? { $addToSet: { flags: flag } } : {}) });
}

const usd = (amount: number) => ({ amount, currency: "USD" as const });

/** Customer-facing order. The street address and phone are left out so a guessed order number plus email reveals little. */
export function publicOrder(o: IOrder) {
  return {
    number: o.number,
    createdAt: o.createdAt.toISOString(),
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    fulfilmentStatus: o.fulfilmentStatus,
    shippingMethod: { label: o.shippingMethod.label, type: o.shippingMethod.type, estimatedDays: o.shippingMethod.estimatedDays ?? null },
    shipTo: o.shippingAddress ? { city: o.shippingAddress.city, state: o.shippingAddress.state, country: o.shippingAddress.country } : null,
    items: o.items.map((i) => ({
      name: i.name,
      variantLabel: i.variantLabel ?? null,
      image: i.image ?? null,
      quantity: i.quantity,
      unitLabel: i.unitLabel ?? null,
      unitPrice: usd(i.unitPriceCents),
      lineTotal: usd(i.lineTotalCents),
    })),
    totals: {
      subtotal: usd(o.totals.subtotalCents),
      discount: usd(o.totals.discountCents),
      loyaltyDiscount: usd(o.totals.loyaltyDiscountCents ?? 0),
      shipping: usd(o.totals.shippingCents),
      tax: usd(o.totals.taxCents),
      taxLabel: o.totals.taxLabel,
      total: usd(o.totals.totalCents),
    },
    coupon: o.coupon?.code ? { code: o.coupon.code, freeShipping: !!o.coupon.freeShipping } : null,
    pointsUsed: o.loyalty?.pointsRedeemed ?? 0,
    tracking: o.tracking?.number ? { carrier: o.tracking.carrier ?? null, number: o.tracking.number, url: o.tracking.url ?? null } : null,
  };
}

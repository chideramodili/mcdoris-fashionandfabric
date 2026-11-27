import type { IOrder } from "../models/Order";

type Fulfilment = IOrder["fulfilmentStatus"];
type OrderStatus = IOrder["orderStatus"];

const NEXT: Record<Fulfilment, Fulfilment[]> = {
  unfulfilled: ["packed", "shipped", "ready_for_pickup", "delivered"],
  packed: ["shipped", "ready_for_pickup", "delivered"],
  shipped: ["delivered"],
  ready_for_pickup: ["delivered"],
  delivered: [],
};

/** Fulfilment only moves forward. Shipped is for deliveries, ready-for-pickup is for store pickup. Returns an error message or null. */
export function checkFulfilmentMove(from: Fulfilment, to: Fulfilment, type: "shipping" | "pickup"): string | null {
  if (from === to) return "The order is already at that status.";
  if (!NEXT[from].includes(to)) return `An order cannot move from "${from}" back or sideways to "${to}".`;
  if (type === "pickup" && to === "shipped") return "This is a store pickup order. Use ready_for_pickup.";
  if (type === "shipping" && to === "ready_for_pickup") return "This order is being delivered. Use shipped.";
  return null;
}

export function orderStatusFor(f: Fulfilment): OrderStatus {
  if (f === "delivered") return "completed";
  if (f === "unfulfilled") return "confirmed";
  return "processing";
}

/** Refund amount rules: positive whole cents, never more than what is left to refund. */
export function checkRefund(totalCents: number, alreadyRefundedCents: number, amountCents: number): string | null {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return "Refund amount must be more than zero (in cents).";
  const left = totalCents - alreadyRefundedCents;
  if (amountCents > left) return `Only ${left} cents can still be refunded.`;
  return null;
}

const usd = (amount: number) => ({ amount, currency: "USD" as const });

export function adminOrderSummary(o: IOrder) {
  return {
    number: o.number,
    createdAt: o.createdAt.toISOString(),
    customer: { name: o.shippingAddress?.name ?? null, email: o.contact.email },
    itemCount: o.items.length,
    total: usd(o.totals.totalCents),
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    fulfilmentStatus: o.fulfilmentStatus,
    shippingType: o.shippingMethod.type,
    flags: o.flags,
  };
}

/** Everything staff need, including the full address, phone, payment references and history. */
export function adminOrder(o: IOrder) {
  return {
    ...adminOrderSummary(o),
    language: o.language,
    contact: o.contact,
    shippingAddress: o.shippingAddress ?? null,
    shippingMethod: o.shippingMethod,
    customerNote: o.notes ?? null,
    marketingOptIn: o.marketingOptIn,
    createAccountRequested: o.createAccountRequested,
    items: o.items.map((i) => ({
      id: String(i._id),
      productId: String(i.product),
      name: i.name,
      variantLabel: i.variantLabel ?? null,
      image: i.image ?? null,
      soldBy: i.soldBy,
      unitLabel: i.unitLabel ?? null,
      quantity: i.quantity,
      unitPrice: usd(i.unitPriceCents),
      lineTotal: usd(i.lineTotalCents),
      weightOunces: i.weightOunces ?? null,
    })),
    totals: {
      subtotal: usd(o.totals.subtotalCents),
      discount: usd(o.totals.discountCents),
      loyaltyDiscount: usd(o.totals.loyaltyDiscountCents ?? 0),
      shipping: usd(o.totals.shippingCents),
      tax: usd(o.totals.taxCents),
      taxLabel: o.totals.taxLabel,
      total: usd(o.totals.totalCents),
      refunded: usd(o.refundedCents ?? 0),
    },
    coupon: o.coupon?.code ? { code: o.coupon.code, type: o.coupon.type, discount: usd(o.coupon.discountCents ?? 0), freeShipping: !!o.coupon.freeShipping } : null,
    loyalty: { pointsRedeemed: o.loyalty?.pointsRedeemed ?? 0, pointsEarned: o.loyalty?.earnedAt ? (o.loyalty?.pointsToEarn ?? 0) : 0, pointsReversed: o.loyalty?.pointsReversed ?? 0 },
    payment: { provider: o.payment.provider ?? null, paymentId: o.payment.paymentId ?? null, paidAt: o.payment.paidAt?.toISOString() ?? null },
    tracking: o.tracking ?? null,
    refunds: (o.refunds ?? []).map((r) => ({ at: r.at.toISOString(), amount: usd(r.amountCents), note: r.note, by: r.by, restocked: r.restocked })),
    internalNotes: (o.internalNotes ?? []).map((n) => ({ at: n.at.toISOString(), by: n.by, text: n.text })),
    history: (o.history ?? []).map((h) => ({ at: h.at.toISOString(), text: h.text })),
  };
}

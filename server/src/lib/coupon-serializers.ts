import type { ICoupon } from "../models/Coupon";

export function adminCoupon(c: ICoupon) {
  return {
    id: String(c._id),
    code: c.code,
    description: c.description ?? null,
    type: c.type,
    percentOff: c.percentOff ?? null,
    amountOffCents: c.amountOffCents ?? null,
    maxDiscountCents: c.maxDiscountCents ?? null,
    minSubtotalCents: c.minSubtotalCents,
    startsAt: c.startsAt?.toISOString() ?? null,
    endsAt: c.endsAt?.toISOString() ?? null,
    maxUses: c.maxUses ?? null,
    usedCount: c.usedCount,
    perCustomerLimit: c.perCustomerLimit ?? null,
    active: c.active,
    createdBy: c.createdBy ?? null,
    createdAt: c.createdAt.toISOString(),
  };
}

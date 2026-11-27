import type { ICoupon } from "../models/Coupon";

export type CouponRules = Pick<
  ICoupon,
  "type" | "percentOff" | "amountOffCents" | "maxDiscountCents" | "minSubtotalCents" | "startsAt" | "endsAt" | "maxUses" | "usedCount" | "active"
>;

/** Same wording for every "not usable" reason except the minimum spend, so codes cannot be guessed or probed. */
export const COUPON_GENERIC = "This code is not valid.";

/** Why a coupon cannot be used right now, or null if it can. Pure: no database. */
export function couponProblem(c: CouponRules, o: { now: Date; subtotalCents: number }): string | null {
  if (!c.active) return COUPON_GENERIC;
  if (c.startsAt && o.now < c.startsAt) return COUPON_GENERIC;
  if (c.endsAt && o.now > c.endsAt) return COUPON_GENERIC;
  if (c.maxUses != null && c.usedCount >= c.maxUses) return COUPON_GENERIC;
  if (o.subtotalCents < c.minSubtotalCents) {
    return `Spend at least $${(c.minSubtotalCents / 100).toFixed(2)} on products to use this code.`;
  }
  return null;
}

/** The discount on the products total (never more than the total). free_shipping has no product discount. */
export function couponDiscount(c: CouponRules, subtotalCents: number): { discountCents: number; freeShipping: boolean } {
  if (c.type === "free_shipping") return { discountCents: 0, freeShipping: true };
  let d = 0;
  if (c.type === "percent") {
    d = Math.floor((subtotalCents * (c.percentOff ?? 0) + 50) / 100); // half up
    if (c.maxDiscountCents != null) d = Math.min(d, c.maxDiscountCents);
  } else {
    d = c.amountOffCents ?? 0;
  }
  return { discountCents: Math.max(0, Math.min(d, subtotalCents)), freeShipping: false };
}

export const normaliseCode = (s: string) => s.trim().toUpperCase();

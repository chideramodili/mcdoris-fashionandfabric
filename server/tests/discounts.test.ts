import { describe, expect, it } from "vitest";
import { couponDiscount, couponProblem, COUPON_GENERIC, type CouponRules } from "../src/lib/coupons";
import { maxRedeemablePoints, pointsEarned, pointsToReverse, redeemProblem, redeemValueCents } from "../src/lib/loyalty";
import { couponCreate, couponUpdate } from "../src/lib/coupon-schemas";
import { BASE_SETTINGS } from "./fixtures";
import { computeTotals, type PricedCart } from "../src/lib/checkout";
import { DEFAULT_SETTINGS, settingsSchema } from "../src/lib/settings";

const base: CouponRules = { type: "percent", percentOff: 10, minSubtotalCents: 0, usedCount: 0, active: true };
const now = new Date("2026-12-10T12:00:00Z");
const L = { enabled: true, confirmedByClient: true, pointsPerDollar: 1, centsPerPoint: 1, minRedeemPoints: 500, maxRedeemPercent: 50 };

describe("coupon rules", () => {
  it("accepts a normal coupon", () => expect(couponProblem(base, { now, subtotalCents: 5000 })).toBeNull());
  it("gives one generic message for inactive, expired, not started and used-up", () => {
    const bad: Partial<CouponRules>[] = [{ active: false }, { endsAt: new Date("2026-12-01") }, { startsAt: new Date("2026-12-20") }, { maxUses: 5, usedCount: 5 }];
    for (const b of bad) expect(couponProblem({ ...base, ...b }, { now, subtotalCents: 5000 })).toBe(COUPON_GENERIC);
  });
  it("tells the customer about a minimum spend", () => {
    expect(couponProblem({ ...base, minSubtotalCents: 5000 }, { now, subtotalCents: 4999 })).toMatch(/\$50\.00/);
  });
  it("percent rounds half up and respects the cap", () => {
    expect(couponDiscount(base, 1005).discountCents).toBe(101); // 100.5 -> 101
    expect(couponDiscount({ ...base, maxDiscountCents: 500 }, 10000).discountCents).toBe(500);
  });
  it("fixed never exceeds the products total; free shipping has no product discount", () => {
    expect(couponDiscount({ ...base, type: "fixed", amountOffCents: 2000 }, 1500).discountCents).toBe(1500);
    expect(couponDiscount({ ...base, type: "free_shipping" }, 1500)).toEqual({ discountCents: 0, freeShipping: true });
  });
});

describe("loyalty points", () => {
  it("earns from the amount paid for products, rounded down; nothing when off", () => {
    expect(pointsEarned(L, 5999)).toBe(59);
    expect(pointsEarned({ ...L, enabled: false }, 5999)).toBe(0);
    expect(pointsEarned({ ...L, pointsPerDollar: 2 }, 5999)).toBe(119);
  });
  it("limits spending by balance, minimum and the percent cap", () => {
    expect(maxRedeemablePoints(L, 10000, 4000)).toBe(2000); // 50% of $40 = $20 = 2000 points
    expect(maxRedeemablePoints(L, 800, 4000)).toBe(800);
    expect(maxRedeemablePoints(L, 400, 4000)).toBe(0); // below the 500 minimum
    expect(redeemValueCents(L, 800)).toBe(800);
  });
  it("explains why points cannot be used", () => {
    expect(redeemProblem(L, 0, 0, 1000)).toBeNull();
    expect(redeemProblem(L, 600, 100, 4000)).toMatch(/do not have/);
    expect(redeemProblem(L, 100, 1000, 4000)).toMatch(/at least 500/);
    expect(redeemProblem(L, 2500, 5000, 4000)).toMatch(/at most 2000/);
    expect(redeemProblem({ ...L, enabled: false }, 600, 1000, 4000)).toMatch(/not available/);
  });
  it("takes back points in proportion to refunds, never twice", () => {
    expect(pointsToReverse(100, 0, 2500, 10000)).toBe(25);
    expect(pointsToReverse(100, 25, 5000, 10000)).toBe(25);
    expect(pointsToReverse(100, 50, 5000, 10000)).toBe(0);
    expect(pointsToReverse(100, 0, 99999, 10000)).toBe(100);
  });
});

describe("totals with discounts", () => {
  const priced: PricedCart = { lines: [], holds: [], subtotalCents: 10000, weightOunces: 10 };
  it("subtracts coupon and points, and taxes the discounted amount", async () => {
    const s = { ...BASE_SETTINGS, tax: { ...BASE_SETTINGS.tax, enabled: true } };
    const { totals } = await computeTotals(s, priced, { country: "US", state: "MD", postalCode: "20912" }, "zone:us", { couponDiscountCents: 1000, freeShipping: false, loyaltyDiscountCents: 500 });
    expect(totals.taxCents).toBe(510); // 6% of 85.00
    expect(totals.totalCents).toBe(10000 - 1000 - 500 + 800 + 510);
  });
  it("free shipping coupon zeroes shipping", async () => {
    const { totals } = await computeTotals(BASE_SETTINGS, priced, { country: "US", state: "MD" }, "zone:us", { couponDiscountCents: 0, freeShipping: true, loyaltyDiscountCents: 0 });
    expect(totals.shippingCents).toBe(0);
    expect(totals.totalCents).toBe(10000);
  });
  it("defaults still validate with the loyalty section", () => expect(settingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true));
});

describe("coupon admin schemas", () => {
  it("requires the matching amount field and upper-cases the code", () => {
    expect(couponCreate.safeParse({ code: "save10", type: "percent" }).success).toBe(false);
    const ok = couponCreate.parse({ code: "save10", type: "percent", percentOff: 10 });
    expect(ok.code).toBe("SAVE10");
    expect(couponCreate.safeParse({ code: "x y", type: "free_shipping" }).success).toBe(false);
    expect(couponCreate.safeParse({ code: "FIXED5", type: "fixed", amountOffCents: 500, percentOff: 5 }).success).toBe(false);
  });
  it("rejects an end date before the start", () => {
    expect(couponCreate.safeParse({ code: "ABC", type: "free_shipping", startsAt: "2026-12-10T00:00:00Z", endsAt: "2026-12-01T00:00:00Z" }).success).toBe(false);
  });
  it("cannot change code or type on update", () => {
    expect(couponUpdate.safeParse({ code: "NEW" }).success).toBe(false);
    expect(couponUpdate.safeParse({ type: "fixed" }).success).toBe(false);
    expect(couponUpdate.safeParse({ active: false }).success).toBe(true);
  });
});

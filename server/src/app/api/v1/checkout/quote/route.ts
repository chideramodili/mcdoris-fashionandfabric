import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { loadCart } from "@/lib/cart";
import { computeTotals, priceCart, rateAddressSchema, rateJson, totalsJson } from "@/lib/checkout";
import { json, readJson, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { earnFor, resolveDiscounts } from "@/lib/discounts";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const schema = z.object({ shippingAddress: rateAddressSchema.nullable().optional(), shippingRateId: z.string().min(1).max(60), redeemPoints: z.number().int().min(0).max(10_000_000).default(0) }).strict();

/** Final totals (items, shipping, tax) for the chosen shipping option. Nothing is created or reserved. */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("checkout-quote", clientIp(req), 60, 10 * 60);
  const body = await readJson(req, schema);
  const settings = await getSettings();
  const { cart } = await loadCart(req, false);
  const priced = await priceCart(cart, settings);
  const user = await getSessionUser(req, "customer");
  const d = await resolveDiscounts({ settings, subtotalCents: priced.subtotalCents, couponCode: cart?.couponCode, user, redeemPoints: body.redeemPoints });
  const { rate, totals } = await computeTotals(settings, priced, body.shippingAddress ?? null, body.shippingRateId, d.adjustments);
  return json({
    shippingRate: rateJson(rate),
    totals: totalsJson(totals),
    coupon: d.coupon ? { code: d.coupon.code, freeShipping: d.adjustments.freeShipping } : null,
    loyalty: d.loyalty ? { ...d.loyalty, pointsUsed: d.pointsToUse, pointsToEarn: earnFor(settings, priced.subtotalCents, d.adjustments) } : null,
  });
});

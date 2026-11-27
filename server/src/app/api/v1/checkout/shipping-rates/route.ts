import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { loadCart } from "@/lib/cart";
import { listRates, priceCart, rateAddressSchema, rateJson } from "@/lib/checkout";
import { json, readJson, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

const schema = z.object({ shippingAddress: rateAddressSchema }).strict();

/** Shipping options for the current cart and destination. `problem` is set when we cannot price it automatically. */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("checkout-rates", clientIp(req), 60, 10 * 60);
  const { shippingAddress } = await readJson(req, schema);
  const settings = await getSettings();
  const { cart } = await loadCart(req, false);
  const priced = await priceCart(cart, settings);
  const result = await listRates(settings, priced, shippingAddress);
  return json({ rates: result.rates.map(rateJson), problem: result.problem ?? null });
});

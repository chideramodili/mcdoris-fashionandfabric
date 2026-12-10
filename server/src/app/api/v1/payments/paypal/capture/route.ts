import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { json, readJson, route } from "@/lib/errors";
import { completePaypalPayment } from "@/lib/paypal-flow";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({ order: z.string().trim().min(3).max(40), token: z.string().trim().min(5).max(80).regex(/^[A-Za-z0-9_-]+$/) }).strict();

/**
 * Called by the confirmation page when the customer comes back from PayPal (the address has ?paypal=1&order=...&token=...).
 * Takes the money and confirms the order. Safe to call again. Result: { status: "paid" | "pending" | "failed" | "review" }.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("paypal-capture", clientIp(req), 30, 60 * 60);
  const { order, token } = await readJson(req, schema);
  const status = await completePaypalPayment(order, token);
  return json({ status });
});

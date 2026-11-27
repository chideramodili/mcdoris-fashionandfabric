import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { publicOrder } from "@/lib/orders";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    orderNumber: z.string().trim().toUpperCase().regex(/^MD-\d{4,10}$/, "Enter an order number like MD-100245"),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  })
  .strict();

/** Guest order tracking by order number plus the email used at checkout. The same message for "wrong" and "not found". */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("track-ip", clientIp(req), 15, 15 * 60);
  const { orderNumber, email } = await readJson(req, schema);
  await rateLimit("track-order", orderNumber, 10, 60 * 60);
  await connectDb();
  const order = await Order.findOne({ number: orderNumber, "contact.email": email });
  if (!order) throw new ApiError(404, "NOT_FOUND", "We couldn't find an order with those details.");
  return json({ order: publicOrder(order) });
});

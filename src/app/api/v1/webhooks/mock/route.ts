import { z } from "zod";
import { connectDb } from "@/lib/db";
import { getEnv, isProd } from "@/lib/env";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { addHistory, markPaid } from "@/lib/orders";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const schema = z.object({ orderNumber: z.string().trim().toUpperCase(), outcome: z.enum(["approved", "declined"]) }).strict();

/** Local testing only: pretends to be the payment provider. It does not exist unless PAYMENT_PROVIDER=mock and not in production. */
export const POST = route(async (req) => {
  if (isProd() || getEnv().PAYMENT_PROVIDER !== "mock") throw new ApiError(404, "NOT_FOUND", "Not found.");
  const { orderNumber, outcome } = await readJson(req, schema);
  await connectDb();
  const order = await Order.findOne({ number: orderNumber });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  if (outcome === "declined") {
    await addHistory(order._id, "Payment attempt declined (mock)");
    return json({ ok: true });
  }
  const changed = await markPaid(order._id, { paymentId: `mock_pay_${Date.now()}`, amountCents: order.totals.totalCents });
  return json({ ok: true, changed });
});

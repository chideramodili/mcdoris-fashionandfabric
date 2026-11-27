import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { publicOrder, tokenMatches } from "@/lib/orders";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

/**
 * The confirmation page polls this after the customer returns from paying. Needs the order number and the
 * statusToken from checkout. Show "paid" only when paymentStatus is "paid": coming back from Clover is not proof.
 */
export const GET = route(async (req, ctx: { params: Promise<{ orderNumber: string }> }) => {
  await rateLimit("order-status", clientIp(req), 120, 10 * 60);
  const { orderNumber } = await ctx.params;
  const token = req.nextUrl.searchParams.get("token") ?? "";
  await connectDb();
  const order = await Order.findOne({ number: orderNumber.toUpperCase() });
  if (!order || !token || !tokenMatches(order, token)) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  return json({ order: publicOrder(order) });
});

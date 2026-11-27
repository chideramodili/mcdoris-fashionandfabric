import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { notifyShipped, resendConfirmation } from "@/lib/notifications";
import { rolesFor } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const schema = z.object({ type: z.enum(["confirmation", "shipped"]) }).strict();

export const POST = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("orders.write") });
  const { number } = await ctx.params;
  const { type } = await readJson(req, schema);
  await rateLimit("resend-email", `${actor._id}:${number}`, 5, 60 * 60);
  await connectDb();
  const order = await Order.findOne({ number: number.toUpperCase() });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  if (order.paymentStatus === "pending" || order.paymentStatus === "failed") throw new ApiError(409, "NOT_PAID", "This order has not been paid.");
  if (type === "shipped" && order.fulfilmentStatus !== "shipped" && order.fulfilmentStatus !== "ready_for_pickup" && order.fulfilmentStatus !== "delivered") {
    throw new ApiError(409, "NOT_SHIPPED", "This order has not shipped yet.");
  }
  const sent = type === "confirmation" ? await resendConfirmation(order) : await notifyShipped(order);
  await audit(req, actor, "order.resend_email", { entity: "order", entityId: order.number, after: { type, sent } });
  return json({ sent });
});

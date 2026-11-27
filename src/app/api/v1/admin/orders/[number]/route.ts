import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { adminOrder } from "@/lib/order-admin";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  await requireStaff(req, { roles: rolesFor("orders.read") });
  const { number } = await ctx.params;
  await connectDb();
  const order = await Order.findOne({ number: number.toUpperCase() });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  return json({ order: adminOrder(order) });
});

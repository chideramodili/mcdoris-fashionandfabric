import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { publicOrder } from "@/lib/orders";
import { requireUser } from "@/lib/session";
import { Order, type IOrder } from "@/models/Order";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ orderNumber: string }> };

/** One of the signed-in customer's own orders, including the full delivery address. */
export const GET = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { orderNumber } = await ctx.params;
  await connectDb();
  const order = await Order.findOne({
    number: orderNumber,
    paymentStatus: { $in: ["paid", "partially_refunded", "refunded"] },
    $or: user.emailVerified ? [{ user: user._id }, { "contact.email": user.email }] : [{ user: user._id }],
  }).lean<IOrder>();
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  const a = order.shippingAddress;
  return json({
    order: {
      ...publicOrder(order),
      shippingAddress: a ? { name: a.name, phone: order.contact.phone ?? null, line1: a.line1, line2: a.line2 ?? null, city: a.city, state: a.state, postalCode: a.postalCode, country: a.country } : null,
      contact: { email: order.contact.email, phone: order.contact.phone ?? null },
    },
  });
});

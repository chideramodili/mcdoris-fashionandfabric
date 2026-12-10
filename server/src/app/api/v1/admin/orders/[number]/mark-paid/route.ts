import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { adminOrder } from "@/lib/order-admin";
import { markPaid } from "@/lib/orders";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const schema = z.object({ reference: z.string().trim().max(80).optional(), note: z.string().trim().max(300).optional() }).strict();

/**
 * Staff confirm that a Zelle payment arrived (the money is in the bank). Only for orders placed with Zelle and still
 * unpaid. The order then goes through the same steps as a paid card order: stock is confirmed, emails and texts go out.
 * If the stock hold had already expired, the stock is taken again, and the order is flagged if it is gone.
 */
export const POST = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("orders.refund") });
  const { number } = await ctx.params;
  const body = await readJson(req, schema);
  await connectDb();

  const order = await Order.findOne({ number: number.toUpperCase() });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  if (order.payment?.provider !== "zelle") throw new ApiError(409, "NOT_MANUAL", "Only Zelle orders can be marked as paid by hand. Card payments confirm themselves.");
  if (!["pending", "failed"].includes(order.paymentStatus)) throw new ApiError(409, "ALREADY_PAID", "This order is already paid.");
  if (order.orderStatus === "cancelled" && order.reservation.state !== "released") throw new ApiError(409, "CANCELLED", "This order was cancelled.");

  const done = await markPaid(order._id, { paymentId: body.reference ? `zelle:${body.reference}` : "zelle", amountCents: order.totals.totalCents });
  if (!done) throw new ApiError(409, "CONFLICT", "This order was just changed. Reload and check it.");
  await Order.updateOne({ _id: order._id }, { $push: { history: { at: new Date(), text: `Zelle payment confirmed by ${actor.name}${body.reference ? ` (ref ${body.reference})` : ""}${body.note ? `: ${body.note}` : ""}` } } });
  await audit(req, actor, "order.mark_paid", { entity: "order", entityId: order.number, after: { method: "zelle", reference: body.reference, totalCents: order.totals.totalCents } });
  const fresh = await Order.findById(order._id);
  return json({ order: fresh ? adminOrder(fresh) : null });
});

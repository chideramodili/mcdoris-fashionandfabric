import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { adminOrder } from "@/lib/order-admin";
import { remainingHolds, restockOrder } from "@/lib/order-restock";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);
const schema = z
  .object({
    items: z.array(z.object({ product: objectId, variantId: objectId.nullable().default(null), quantity: z.number().positive().max(1_000_000) }).strict()).min(1).max(50),
    note: z.string().trim().min(3, "Please say why").max(300),
  })
  .strict();

/** What can still be put back in stock for this order (items sold minus items already put back). */
export const GET = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  await requireStaff(req, { roles: rolesFor("orders.read") });
  const { number } = await ctx.params;
  await connectDb();
  const order = await Order.findOne({ number: number.toUpperCase() });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  const remaining = remainingHolds(order);
  return json({
    items: order.reservation.holds.map((h, i) => ({ product: String(h.product), variantId: h.variantId ? String(h.variantId) : null, sold: h.quantity, canPutBack: remaining[i]?.quantity ?? 0 })),
  });
});

/**
 * Goods came back (even part of an order): put them back in stock. This only changes stock, not money; record any
 * refund separately. Body: { items: [{ product, variantId?, quantity }], note }.
 */
export const POST = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("orders.refund") });
  const { number } = await ctx.params;
  const body = await readJson(req, schema);
  await connectDb();

  const order = await Order.findOne({ number: number.toUpperCase() });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  if (!["paid", "partially_refunded", "refunded"].includes(order.paymentStatus)) throw new ApiError(409, "NOT_PAID", "Only paid orders can be put back in stock.");

  const done = await restockOrder(order._id, body.items);
  const text = `Put back in stock by ${actor.name}: ${body.items.map((i) => i.quantity).join(", ")} (${body.note})`;
  await Order.updateOne({ _id: order._id }, { $push: { history: { at: new Date(), text } } });
  await audit(req, actor, "order.restock", { entity: "order", entityId: order.number, after: { items: done, note: body.note } });
  const fresh = await Order.findById(order._id);
  return json({ order: fresh ? adminOrder(fresh) : null, restocked: done });
});

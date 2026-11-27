import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { adminOrder, checkRefund } from "@/lib/order-admin";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { restockStock } from "@/lib/stock";
import { audit } from "@/lib/audit";
import { reversePointsForRefund } from "@/lib/discounts";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    amountCents: z.number().int().positive().max(100_000_000),
    note: z.string().trim().min(3, "Please say why").max(300),
    restock: z.boolean().default(false), // put the items back in stock (only when the whole order is refunded)
  })
  .strict();

/**
 * RECORDS a refund that staff have already issued in Clover (Clover dashboard > the payment > Refund).
 * All sales are final, so this is for genuine exceptions. It does not move money by itself.
 */
export const POST = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("orders.refund") });
  const { number } = await ctx.params;
  const body = await readJson(req, schema);
  await connectDb();

  const order = await Order.findOne({ number: number.toUpperCase() });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  if (order.paymentStatus !== "paid" && order.paymentStatus !== "partially_refunded") {
    throw new ApiError(409, "NOT_PAID", "Only paid orders can be refunded.");
  }
  const problem = checkRefund(order.totals.totalCents, order.refundedCents ?? 0, body.amountCents);
  if (problem) throw new ApiError(422, "VALIDATION_ERROR", problem, { amountCents: problem });

  const newRefunded = (order.refundedCents ?? 0) + body.amountCents;
  const full = newRefunded === order.totals.totalCents;
  if (body.restock && !full) throw new ApiError(422, "VALIDATION_ERROR", "Restock is only possible when the whole order is refunded.", { restock: "Not allowed" });

  const now = new Date();
  // The refundedCents match stops two staff members (or a double click) from refunding the same money twice.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, refundedCents: order.refundedCents ?? 0 },
    {
      $set: { refundedCents: newRefunded, paymentStatus: full ? "refunded" : "partially_refunded", ...(full ? { orderStatus: "cancelled" } : {}) },
      $push: {
        refunds: { at: now, amountCents: body.amountCents, note: body.note, by: actor.email, restocked: body.restock },
        history: { at: now, text: `${full ? "Full" : "Partial"} refund of ${(body.amountCents / 100).toFixed(2)} USD recorded by ${actor.name}` },
      },
    },
    { new: true },
  );
  if (!updated) throw new ApiError(409, "CONFLICT", "This order was just changed. Reload and check before refunding again.");

  if (body.restock) {
    await restockStock(order.reservation.holds.map((h) => ({ product: h.product, variantId: h.variantId ?? null, quantity: h.quantity })));
  }
  await reversePointsForRefund(order, newRefunded).catch((e) => console.error("Could not reverse points:", e));
  await audit(req, actor, "order.refund", {
    entity: "order",
    entityId: updated.number,
    before: { refundedCents: order.refundedCents ?? 0 },
    after: { refundedCents: newRefunded, amountCents: body.amountCents, full, restock: body.restock, note: body.note },
  });
  return json({ order: adminOrder(updated) });
});

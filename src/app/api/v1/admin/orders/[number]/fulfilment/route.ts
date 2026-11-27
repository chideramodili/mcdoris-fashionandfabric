import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { httpsUrl } from "@/lib/admin-schemas";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { notifyShipped } from "@/lib/notifications";
import { adminOrder, checkFulfilmentMove, orderStatusFor } from "@/lib/order-admin";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { FULFILMENT_STATUSES, Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    status: z.enum(FULFILMENT_STATUSES),
    tracking: z
      .object({ carrier: z.string().trim().max(40).optional(), number: z.string().trim().min(1).max(60), url: httpsUrl.optional() })
      .strict()
      .optional(),
  })
  .strict();

/** Moves an order forward: packed -> shipped (with tracking) -> delivered, or ready_for_pickup for store pickup. The customer is emailed on shipped / ready_for_pickup. */
export const POST = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("orders.write") });
  const { number } = await ctx.params;
  const body = await readJson(req, schema);
  await connectDb();

  const order = await Order.findOne({ number: number.toUpperCase() });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  if (order.paymentStatus !== "paid" && order.paymentStatus !== "partially_refunded") {
    throw new ApiError(409, "NOT_PAID", "Only paid orders can be fulfilled.");
  }
  const problem = checkFulfilmentMove(order.fulfilmentStatus, body.status, order.shippingMethod.type);
  if (problem) throw new ApiError(409, "BAD_TRANSITION", problem);
  if (body.status === "shipped" && !body.tracking) {
    throw new ApiError(422, "VALIDATION_ERROR", "Add a tracking number when marking an order as shipped.", { tracking: "Required" });
  }

  const now = new Date();
  const label = body.status.replace(/_/g, " ");
  // Only succeeds if nobody else moved the order in the meantime.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, fulfilmentStatus: order.fulfilmentStatus },
    {
      $set: { fulfilmentStatus: body.status, orderStatus: orderStatusFor(body.status), ...(body.tracking ? { tracking: body.tracking } : {}) },
      $push: { history: { at: now, text: `Marked ${label} by ${actor.name}` } },
    },
    { new: true },
  );
  if (!updated) throw new ApiError(409, "CONFLICT", "Someone else just changed this order. Reload and try again.");

  await audit(req, actor, "order.fulfilment", { entity: "order", entityId: updated.number, before: { fulfilmentStatus: order.fulfilmentStatus }, after: { fulfilmentStatus: body.status, tracking: body.tracking } });

  let emailSent: boolean | null = null;
  if (body.status === "shipped" || body.status === "ready_for_pickup") emailSent = await notifyShipped(updated);
  return json({ order: adminOrder(updated), emailSent });
});

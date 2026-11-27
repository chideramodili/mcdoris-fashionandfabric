import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { adminOrder } from "@/lib/order-admin";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

const schema = z.object({ text: z.string().trim().min(1).max(1000) }).strict();

/** Internal notes are visible to staff only, never to the customer. */
export const POST = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("orders.write") });
  const { number } = await ctx.params;
  const { text } = await readJson(req, schema);
  await connectDb();
  const updated = await Order.findOneAndUpdate(
    { number: number.toUpperCase() },
    { $push: { internalNotes: { at: new Date(), by: actor.name, text } } },
    { new: true },
  );
  if (!updated) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  await audit(req, actor, "order.note", { entity: "order", entityId: updated.number });
  return json({ order: adminOrder(updated) }, { status: 201 });
});

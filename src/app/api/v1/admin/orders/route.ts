import type { QueryFilter } from "mongoose";
import { connectDb } from "@/lib/db";
import { parsePaging } from "@/lib/catalogue";
import { json, route } from "@/lib/errors";
import { adminOrderSummary } from "@/lib/order-admin";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { FULFILMENT_STATUSES, ORDER_STATUSES, Order, PAYMENT_STATUSES, type IOrder } from "@/models/Order";

export const dynamic = "force-dynamic";

/**
 * Order list. Unpaid checkouts are hidden unless asked for: by default only paid, refunded and part-refunded orders show.
 * Filters: paymentStatus (or "all"), orderStatus, fulfilmentStatus, q (order number or email), flagged=true, page, limit.
 */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("orders.read") });
  const sp = req.nextUrl.searchParams;
  const { page, limit, skip } = parsePaging(sp, 25);
  await connectDb();

  const filter: QueryFilter<IOrder> = {};
  const pay = sp.get("paymentStatus");
  if (pay === "all") {
    // everything
  } else if (pay && (PAYMENT_STATUSES as readonly string[]).includes(pay)) {
    filter.paymentStatus = pay as IOrder["paymentStatus"];
  } else {
    filter.paymentStatus = { $in: ["paid", "refunded", "partially_refunded"] };
  }
  const os = sp.get("orderStatus");
  if (os && (ORDER_STATUSES as readonly string[]).includes(os)) filter.orderStatus = os as IOrder["orderStatus"];
  const fs = sp.get("fulfilmentStatus");
  if (fs && (FULFILMENT_STATUSES as readonly string[]).includes(fs)) filter.fulfilmentStatus = fs as IOrder["fulfilmentStatus"];
  if (sp.get("flagged") === "true") filter["flags.0"] = { $exists: true };
  const q = sp.get("q")?.trim().slice(0, 100);
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ number: { $regex: `^${safe}`, $options: "i" } }, { "contact.email": { $regex: safe, $options: "i" } }];
  }

  const [items, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), Order.countDocuments(filter)]);
  return json({ items: items.map(adminOrderSummary), page, limit, total });
});

import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { publicOrder } from "@/lib/orders";
import { requireUser } from "@/lib/session";
import { Order, type IOrder } from "@/models/Order";
import type { QueryFilter } from "mongoose";

export const dynamic = "force-dynamic";

/**
 * The signed-in customer's orders, newest first. Paid and in-progress orders only (unpaid attempts are hidden).
 * Orders placed as a guest with the same email appear too, but only once the account's email is verified.
 */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page")) || 1);
  const limit = 20;
  await connectDb();
  const filter: QueryFilter<IOrder> = {
    paymentStatus: { $in: ["paid", "partially_refunded", "refunded"] },
    $or: user.emailVerified ? [{ user: user._id }, { "contact.email": user.email }] : [{ user: user._id }],
  };
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .lean<IOrder[]>(),
    Order.countDocuments(filter),
  ]);
  return json({ orders: orders.map(publicOrder), page, pageSize: limit, total });
});

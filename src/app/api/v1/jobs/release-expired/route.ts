import { timingSafeEqual } from "node:crypto";
import { connectDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";
import { expireUnpaid } from "@/lib/orders";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

/**
 * Scheduled clean-up: gives back the stock of orders that were never paid within 30 minutes.
 * Call it every 10-15 minutes with the header  Authorization: Bearer <CRON_SECRET>  (Vercel Cron does this itself).
 */
export const GET = route(async (req) => {
  const secret = getEnv().CRON_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const ok = !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) throw new ApiError(401, "UNAUTHENTICATED", "Unauthorized.");

  await connectDb();
  const due = await Order.find({ paymentStatus: "pending", "reservation.state": "held", "reservation.expiresAt": { $lt: new Date() } })
    .select("_id")
    .limit(200)
    .lean();
  let released = 0;
  for (const o of due) if (await expireUnpaid(o._id)) released++;
  return json({ checked: due.length, released });
});

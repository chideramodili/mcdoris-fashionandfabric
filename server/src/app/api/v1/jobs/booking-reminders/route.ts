import { timingSafeEqual } from "node:crypto";
import { connectDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";
import { notifyBooking } from "@/lib/notifications";
import { Booking } from "@/models/Booking";

export const dynamic = "force-dynamic";

/** Sends a reminder email to confirmed bookings starting within the next 24 hours (once each). Call hourly with  Authorization: Bearer <CRON_SECRET>. */
export const GET = route(async (req) => {
  const secret = getEnv().CRON_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const ok = !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) throw new ApiError(401, "UNAUTHENTICATED", "Unauthorized.");

  await connectDb();
  const now = new Date();
  const due = await Booking.find({ status: "confirmed", reminderSentAt: { $exists: false }, start: { $gt: new Date(now.getTime() + 60 * 60 * 1000), $lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) } })
    .select("_id")
    .limit(200)
    .lean();
  let sent = 0;
  for (const d of due) {
    // Claim first so two overlapping runs never email the same person twice.
    const b = await Booking.findOneAndUpdate({ _id: d._id, reminderSentAt: { $exists: false } }, { $set: { reminderSentAt: new Date() } }, { new: true });
    if (!b) continue;
    if (await notifyBooking("reminder", b).catch(() => false)) sent++;
  }
  return json({ checked: due.length, sent });
});

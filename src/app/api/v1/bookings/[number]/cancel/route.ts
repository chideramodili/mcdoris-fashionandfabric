import { after } from "next/server";
import { assertCsrf } from "@/lib/csrf";
import { bookingForCustomer } from "@/lib/booking-access";
import { cancelBody } from "@/lib/booking-schemas";
import { cancelBooking, canCustomerCancel, publicBooking } from "@/lib/bookings";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { notifyBooking } from "@/lib/notifications";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { getSessionUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Booking } from "@/models/Booking";

export const dynamic = "force-dynamic";

/** Cancel your own booking (body { token } for guests; signed-in owners need no token). Frees the time at once. */
export const POST = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  assertCsrf(req);
  await rateLimit("booking-cancel", clientIp(req), 10, 10 * 60);
  const { number } = await ctx.params;
  const { token } = await readJson(req, cancelBody);
  const b = await bookingForCustomer(req, number, token);
  const settings = await getSettings();
  if (b.status === "cancelled") return json({ booking: publicBooking(b, b.language, settings.booking) });
  if (!canCustomerCancel(b, settings.booking)) {
    throw new ApiError(409, "TOO_LATE_TO_CANCEL", `Online cancellation closes ${settings.booking.cancelHoursBefore} hours before the appointment. Please call or WhatsApp us.`);
  }
  const done = await cancelBooking(b._id, "Cancelled by the customer");
  const fresh = (await Booking.findById(b._id))!;
  if (done) {
    await audit(req, await getSessionUser(req, "customer"), "booking.cancel", { entity: "booking", entityId: b.number, actorEmail: b.customer.email });
    after(() => notifyBooking("cancelled", fresh, { alertShop: false }).catch((e) => console.error("Booking email failed:", e)));
  }
  return json({ booking: publicBooking(fresh, fresh.language, settings.booking) });
});

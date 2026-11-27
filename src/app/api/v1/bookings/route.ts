import { after } from "next/server";
import { assertCsrf } from "@/lib/csrf";
import { parseLang } from "@/lib/catalogue";
import { bookingCreate } from "@/lib/booking-schemas";
import { createBooking, publicBooking } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { notifyBooking } from "@/lib/notifications";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { getSessionUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Service, type IService } from "@/models/Service";

export const dynamic = "force-dynamic";

/** Book a service. Guests are allowed. Returns the booking and a private `manageToken` for the customer's own link. */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("booking-create", clientIp(req), 8, 10 * 60);
  const body = await readJson(req, bookingCreate);
  await rateLimit("booking-create-email", body.customer.email, 10, 24 * 60 * 60);
  const settings = await getSettings();
  if (!settings.booking.enabled) throw new ApiError(404, "NOT_FOUND", "Online booking is not available right now.");
  await connectDb();
  const service = await Service.findOne({ slug: body.serviceSlug, active: true }).lean<IService>();
  if (!service) throw new ApiError(404, "NOT_FOUND", "Service not found.");
  const user = await getSessionUser(req, "customer");

  const { booking, manageToken } = await createBooking({
    service,
    start: new Date(body.start),
    customer: body.customer,
    notes: body.notes,
    notify: { sms: body.smsOptIn && settings.messaging.smsEnabled, whatsapp: body.whatsappOptIn && settings.messaging.whatsappEnabled },
    userId: user?._id,
    language: parseLang(req.nextUrl.searchParams.get("lang")),
    source: "online",
    status: settings.booking.autoConfirm ? "confirmed" : "pending",
    settings: settings.booking,
  });
  await audit(req, user, "booking.create", { entity: "booking", entityId: booking.number, actorEmail: body.customer.email });
  after(() => notifyBooking(booking.status === "pending" ? "pending" : "confirmed", booking, { manageToken, alertShop: true }).catch((e) => console.error("Booking email failed:", e)));
  return json({ booking: publicBooking(booking, booking.language, settings.booking), manageToken }, { status: 201 });
});

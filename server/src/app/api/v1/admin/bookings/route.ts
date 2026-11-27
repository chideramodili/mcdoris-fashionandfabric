import type { QueryFilter } from "mongoose";
import { after } from "next/server";
import { assertCsrf } from "@/lib/csrf";
import { parseLang } from "@/lib/catalogue";
import { staffBookingCreate } from "@/lib/booking-schemas";
import { adminBooking, createBooking } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { notifyBooking } from "@/lib/notifications";
import { rolesFor } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { requireStaff } from "@/lib/session";
import { isDateString, zonedToUtc, addDays } from "@/lib/time";
import { audit } from "@/lib/audit";
import { BOOKING_STATUSES, Booking, type IBooking } from "@/models/Booking";
import { Service, type IService } from "@/models/Service";

export const dynamic = "force-dynamic";

/** ?status= &from=YYYY-MM-DD &to=YYYY-MM-DD (shop-local, inclusive) &q=(number, email, name or phone) &page= */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("bookings.read") });
  const sp = req.nextUrl.searchParams;
  const settings = await getSettings();
  const tz = settings.booking.timezone;
  const filter: QueryFilter<IBooking> = {};
  const status = sp.get("status");
  if (status) {
    if (!(BOOKING_STATUSES as readonly string[]).includes(status)) throw new ApiError(422, "VALIDATION_ERROR", "Unknown status.", { status: "Invalid" });
    filter.status = status as IBooking["status"];
  }
  const from = sp.get("from");
  const to = sp.get("to");
  if ((from && !isDateString(from)) || (to && !isDateString(to))) throw new ApiError(422, "VALIDATION_ERROR", "Use dates like 2026-12-15.");
  if (from || to) filter.start = { ...(from ? { $gte: zonedToUtc(from, "00:00", tz) } : {}), ...(to ? { $lt: zonedToUtc(addDays(to, 1), "00:00", tz) } : {}) };
  const q = (sp.get("q") ?? "").trim().slice(0, 80);
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ number: q.toUpperCase() }, { "customer.email": q.toLowerCase() }, { "customer.name": { $regex: safe, $options: "i" } }, { "customer.phone": { $regex: safe } }];
  }
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const limit = 50;
  await connectDb();
  const [list, total] = await Promise.all([Booking.find(filter).sort({ start: from || to || status === "confirmed" || status === "pending" ? 1 : -1 }).skip((page - 1) * limit).limit(limit).lean<IBooking[]>(), Booking.countDocuments(filter)]);
  return json({ bookings: list.map(adminBooking), page, pageSize: limit, total });
});

/** Staff enters a booking taken by phone, WhatsApp or in the shop. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("bookings.write") });
  const body = await readJson(req, staffBookingCreate);
  const settings = await getSettings();
  await connectDb();
  const service = await Service.findOne({ slug: body.serviceSlug }).lean<IService>();
  if (!service) throw new ApiError(404, "NOT_FOUND", "Service not found.");
  const { booking, manageToken } = await createBooking({
    service,
    start: new Date(body.start),
    customer: body.customer,
    notes: body.notes,
    notify: { sms: body.smsOptIn && settings.messaging.smsEnabled, whatsapp: body.whatsappOptIn && settings.messaging.whatsappEnabled },
    language: parseLang(req.nextUrl.searchParams.get("lang")),
    source: "staff",
    status: body.status,
    settings: settings.booking,
  });
  await audit(req, actor, "booking.create_staff", { entity: "booking", entityId: booking.number });
  if (body.notifyCustomer) after(() => notifyBooking(booking.status === "pending" ? "pending" : "confirmed", booking, { manageToken }).catch((e) => console.error("Booking email failed:", e)));
  return json({ booking: adminBooking(booking) }, { status: 201 });
});

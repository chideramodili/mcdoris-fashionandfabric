import { addDays, isDateString, localParts } from "@/lib/time";
import { availability } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { Service, type IService } from "@/models/Service";

export const dynamic = "force-dynamic";

/**
 * Free start times. ?from=YYYY-MM-DD (shop-local date, default today) &days=1..31 (default 7).
 * Times are ISO instants (UTC); show them in the shop's `timezone`.
 */
export const GET = route(async (req, ctx: { params: Promise<{ slug: string }> }) => {
  await rateLimit("availability", clientIp(req), 120, 10 * 60);
  const { slug } = await ctx.params;
  const settings = await getSettings();
  if (!settings.booking.enabled) throw new ApiError(404, "NOT_FOUND", "Online booking is not available right now.");
  await connectDb();
  const service = await Service.findOne({ slug, active: true }).lean<IService>();
  if (!service) throw new ApiError(404, "NOT_FOUND", "Service not found.");

  const today = localParts(new Date(), settings.booking.timezone).date;
  const from = req.nextUrl.searchParams.get("from") ?? today;
  if (!isDateString(from)) throw new ApiError(422, "VALIDATION_ERROR", "Use a date like 2026-12-15.", { from: "Invalid date" });
  const days = Number(req.nextUrl.searchParams.get("days") ?? 7);
  if (!Number.isInteger(days) || days < 1 || days > 31) throw new ApiError(422, "VALIDATION_ERROR", "days must be between 1 and 31.", { days: "1-31" });

  const result = await availability(service, from, days, settings.booking);
  return json({
    service: { slug: service.slug, durationMinutes: service.durationMinutes },
    timezone: settings.booking.timezone,
    from,
    to: addDays(from, days - 1),
    days: result.map((d) => ({ date: d.date, slots: d.slots.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString() })) })),
  });
});

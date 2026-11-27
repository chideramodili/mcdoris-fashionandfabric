import { after } from "next/server";
import { assertCsrf } from "@/lib/csrf";
import { staffBookingUpdate } from "@/lib/booking-schemas";
import { adminBooking, cancelBooking } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { notifyBooking } from "@/lib/notifications";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Booking } from "@/models/Booking";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ number: string }> };
const notFound = () => new ApiError(404, "NOT_FOUND", "Booking not found.");

export const GET = route<Ctx>(async (req, ctx) => {
  await requireStaff(req, { roles: rolesFor("bookings.read") });
  const { number } = await ctx.params;
  await connectDb();
  const b = await Booking.findOne({ number: number.toUpperCase() }).lean();
  if (!b) throw notFound();
  return json({ booking: adminBooking(b) });
});

/**
 * Change a booking's status: confirmed (accept a pending one), cancelled (frees the time), completed, no_show.
 * Allowed moves: pending -> confirmed/cancelled; confirmed -> cancelled/completed/no_show.
 */
export const PATCH = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("bookings.write") });
  const { number } = await ctx.params;
  const body = await readJson(req, staffBookingUpdate);
  await connectDb();
  const b = await Booking.findOne({ number: number.toUpperCase() });
  if (!b) throw notFound();

  const allowed: Record<string, string[]> = { pending: ["confirmed", "cancelled"], confirmed: ["cancelled", "completed", "no_show"] };
  if (!(allowed[b.status] ?? []).includes(body.status)) throw new ApiError(409, "INVALID_TRANSITION", `A ${b.status.replace("_", " ")} booking cannot be changed to ${body.status.replace("_", " ")}.`);

  const note = body.note ? ` (${body.note})` : "";
  if (body.status === "cancelled") {
    await cancelBooking(b._id, `Cancelled by ${actor.name}${note}`);
  } else {
    const r = await Booking.updateOne({ _id: b._id, status: b.status }, { $set: { status: body.status }, $push: { history: { at: new Date(), text: `Marked ${body.status.replace("_", " ")} by ${actor.name}${note}` } } });
    if (r.modifiedCount !== 1) throw new ApiError(409, "CONFLICT", "This booking was just changed. Reload and try again.");
  }
  const fresh = (await Booking.findById(b._id))!;
  await audit(req, actor, "booking.update", { entity: "booking", entityId: b.number, before: { status: b.status }, after: { status: fresh.status, note: body.note } });
  if (body.notifyCustomer && (body.status === "cancelled" || body.status === "confirmed")) {
    after(() => notifyBooking(body.status === "cancelled" ? "cancelled" : "confirmed", fresh).catch((e) => console.error("Booking email failed:", e)));
  }
  return json({ booking: adminBooking(fresh.toObject()) });
});

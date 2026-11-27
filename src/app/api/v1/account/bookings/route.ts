import { parseLang } from "@/lib/catalogue";
import { publicBooking } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/session";
import { Booking, type IBooking } from "@/models/Booking";

export const dynamic = "force-dynamic";

/** The signed-in customer's bookings, newest first. Bookings made as a guest with the same email appear once the email is verified. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  const settings = await getSettings();
  await connectDb();
  const list = await Booking.find({ $or: user.emailVerified ? [{ user: user._id }, { "customer.email": user.email }] : [{ user: user._id }] })
    .sort({ start: -1 })
    .limit(100)
    .lean<IBooking[]>();
  return json({ bookings: list.map((b) => publicBooking(b, lang, settings.booking)) });
});

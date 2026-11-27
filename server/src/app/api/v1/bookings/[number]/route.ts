import { parseLang } from "@/lib/catalogue";
import { bookingForCustomer } from "@/lib/booking-access";
import { publicBooking } from "@/lib/bookings";
import { json, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** The customer's own booking: ?token=<manageToken from the email link>, or signed in as the account that booked. */
export const GET = route(async (req, ctx: { params: Promise<{ number: string }> }) => {
  await rateLimit("booking-view", clientIp(req), 30, 10 * 60);
  const { number } = await ctx.params;
  const b = await bookingForCustomer(req, number, req.nextUrl.searchParams.get("token"));
  const settings = await getSettings();
  return json({ booking: publicBooking(b, parseLang(req.nextUrl.searchParams.get("lang")), settings.booking) });
});

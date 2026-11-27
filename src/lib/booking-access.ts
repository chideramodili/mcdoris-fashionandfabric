import type { NextRequest } from "next/server";
import { connectDb } from "./db";
import { tokenOk } from "./bookings";
import { ApiError } from "./errors";
import { getSessionUser } from "./session";
import { Booking, type IBooking } from "../models/Booking";

/**
 * A customer may see or cancel a booking if they hold its private link token, or are signed in as the account that made it.
 * Every failure gives the same 404, so booking numbers cannot be probed.
 */
export async function bookingForCustomer(req: NextRequest, number: string, token?: string | null): Promise<IBooking> {
  await connectDb();
  const b = await Booking.findOne({ number: number.toUpperCase() });
  const notFound = new ApiError(404, "NOT_FOUND", "Booking not found.");
  if (!b) throw notFound;
  if (token && tokenOk(b, token)) return b;
  const user = await getSessionUser(req, "customer");
  if (user && b.user && String(b.user) === String(user._id)) return b;
  throw notFound;
}

import { addDays, localParts, zonedToUtc } from "./time";
import { totalsOnly, type Range } from "./reports";
import { Booking } from "../models/Booking";
import { ContactMessage } from "../models/ContactMessage";
import { Order, type IOrder } from "../models/Order";
import { Product, type IProduct } from "../models/Product";
import { Review } from "../models/Review";
import { Subscriber } from "../models/Subscriber";
import { User } from "../models/User";

const rangeOf = (from: string, to: string, tz: string): Range => ({ from, to, timezone: tz, start: zonedToUtc(from, "00:00", tz), endExclusive: zonedToUtc(addDays(to, 1), "00:00", tz) });

/** The owner's home screen. Money figures are only filled in when `includeMoney` is true (owner/manager); other staff see work to do. */
export async function dashboard(tz: string, includeMoney: boolean, now = new Date()) {
  const today = localParts(now, tz).date;
  const todayR = rangeOf(today, today, tz);
  const week = rangeOf(addDays(today, -6), today, tz);
  const month = rangeOf(addDays(today, -29), today, tz);
  const next7 = rangeOf(today, addDays(today, 6), tz);
  const lowFilter = { status: "published", stockMode: "ready_stock", $expr: { $lte: ["$stock", "$lowStockThreshold"] } } as const;

  const [ordersToShip, bookingsPending, reviewsPending, messagesUnhandled, lowStock, outOfStock, lowList, bookingsToday, bookingsWeek, recent] = await Promise.all([
    Order.countDocuments({ paymentStatus: { $in: ["paid", "partially_refunded"] }, orderStatus: { $nin: ["cancelled", "completed"] }, fulfilmentStatus: { $in: ["unfulfilled", "packed"] } }),
    Booking.countDocuments({ status: "pending", start: { $gte: now } }),
    Review.countDocuments({ status: "pending" }),
    ContactMessage.countDocuments({ handled: false }),
    Product.countDocuments(lowFilter),
    Product.countDocuments({ status: "published", stockMode: "ready_stock", stock: 0 }),
    Product.find(lowFilter).sort({ stock: 1 }).limit(10).select("name slug stock lowStockThreshold").lean<IProduct[]>(),
    Booking.countDocuments({ status: { $in: ["pending", "confirmed"] }, start: { $gte: todayR.start, $lt: todayR.endExclusive } }),
    Booking.countDocuments({ status: { $in: ["pending", "confirmed"] }, start: { $gte: next7.start, $lt: next7.endExclusive } }),
    Order.find({ paymentStatus: { $in: ["paid", "partially_refunded", "refunded"] } }).sort({ "payment.paidAt": -1 }).limit(8).lean<IOrder[]>(),
  ]);

  const out: Record<string, unknown> = {
    generatedAt: now.toISOString(),
    timezone: tz,
    today,
    needsAttention: { ordersToShip, bookingsPending, reviewsPending, messagesUnhandled, lowStock, outOfStock },
    lowStockProducts: lowList.map((p) => ({ id: String(p._id), name: p.name, slug: p.slug, stock: p.stock, lowStockThreshold: p.lowStockThreshold })),
    bookings: { today: bookingsToday, next7Days: bookingsWeek },
    recentOrders: recent.map((o) => ({ number: o.number, email: o.contact.email, totalCents: o.totals.totalCents, paymentStatus: o.paymentStatus, fulfilmentStatus: o.fulfilmentStatus, paidAt: o.payment.paidAt?.toISOString() ?? null })),
    sales: null,
    customers: null,
    subscribers: null,
  };
  if (includeMoney) {
    const [t, w, m, newCustomers, confirmed] = await Promise.all([
      totalsOnly(todayR), totalsOnly(week), totalsOnly(month),
      User.countDocuments({ role: "customer", createdAt: { $gte: month.start } }),
      Subscriber.countDocuments({ status: "confirmed" }),
    ]);
    out.sales = { today: t, last7Days: w, last30Days: m };
    out.customers = { newLast30Days: newCustomers };
    out.subscribers = { confirmed };
  }
  return out;
}

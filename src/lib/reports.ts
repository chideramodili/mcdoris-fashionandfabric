import { z } from "zod";
import { ApiError } from "./errors";
import { addDays, isDateString, localParts, zonedToUtc } from "./time";
import type { QueryFilter } from "mongoose";
import { Order, type IOrder } from "../models/Order";

/** "Sales" means orders that were paid (including ones later refunded), counted on the day the payment arrived, in the shop's own time zone. */
export const PAID_STATUSES = ["paid", "partially_refunded", "refunded"] as const;
const MAX_DAYS = 731;

export type Range = { from: string; to: string; start: Date; endExclusive: Date; timezone: string };

/** from/to are shop-local calendar dates, both included. Default: the last 30 days up to today. */
export function parseRange(fromIn: string | null, toIn: string | null, timezone: string, now = new Date()): Range {
  const today = localParts(now, timezone).date;
  const to = toIn || today;
  const from = fromIn || addDays(to, -29);
  if (!isDateString(from) || !isDateString(to)) throw new ApiError(422, "VALIDATION_ERROR", "Dates must look like 2026-12-31.", { from: "Use YYYY-MM-DD" });
  if (from > to) throw new ApiError(422, "VALIDATION_ERROR", "The start date is after the end date.", { from: "Must not be after the end date" });
  if ((Date.parse(to) - Date.parse(from)) / 86400000 + 1 > MAX_DAYS) throw new ApiError(422, "VALIDATION_ERROR", "Please choose a range of two years or less.", { to: "Range too long" });
  return { from, to, start: zonedToUtc(from, "00:00", timezone), endExclusive: zonedToUtc(addDays(to, 1), "00:00", timezone), timezone };
}

export const groupSchema = z.enum(["day", "week", "month"]).default("day");

const paidMatch = (r: Range) => ({ paymentStatus: { $in: PAID_STATUSES as unknown as string[] }, "payment.paidAt": { $gte: r.start, $lt: r.endExclusive } });

export type Bucket = { period: string; orders: number; grossCents: number; refundedCents: number; netCents: number; taxCents: number; shippingCents: number; discountCents: number };
const empty = (period: string): Bucket => ({ period, orders: 0, grossCents: 0, refundedCents: 0, netCents: 0, taxCents: 0, shippingCents: 0, discountCents: 0 });

/**
 * gross = what customers paid (items - discounts + shipping + tax); refunded = money given back; net = gross - refunded.
 * Refunds are shown against the day the order was paid, not the day the refund happened.
 */
export async function salesReport(r: Range, group: z.infer<typeof groupSchema>) {
  const rows = await Order.aggregate<Bucket & { _id: string }>([
    { $match: paidMatch(r) },
    { $group: {
        _id: { $dateToString: { format: group === "month" ? "%Y-%m" : "%Y-%m-%d", timezone: r.timezone, date: { $dateTrunc: { date: "$payment.paidAt", unit: group, timezone: r.timezone, startOfWeek: "monday" } } } },
        orders: { $sum: 1 },
        grossCents: { $sum: "$totals.totalCents" },
        refundedCents: { $sum: "$refundedCents" },
        taxCents: { $sum: "$totals.taxCents" },
        shippingCents: { $sum: "$totals.shippingCents" },
        discountCents: { $sum: { $add: ["$totals.discountCents", { $ifNull: ["$totals.loyaltyDiscountCents", 0] }] } },
    } },
    { $sort: { _id: 1 } },
  ]);
  const byPeriod = new Map<string, Bucket>(rows.map((x) => [x._id, { period: x._id, orders: x.orders, grossCents: x.grossCents, refundedCents: x.refundedCents, netCents: x.grossCents - x.refundedCents, taxCents: x.taxCents, shippingCents: x.shippingCents, discountCents: x.discountCents }]));
  let series = [...byPeriod.values()];
  if (group === "day") { // give charts a zero for quiet days
    series = [];
    for (let d = r.from; d <= r.to; d = addDays(d, 1)) series.push(byPeriod.get(d) ?? empty(d));
  }
  const totals = series.reduce((t, b) => ({ ...t, orders: t.orders + b.orders, grossCents: t.grossCents + b.grossCents, refundedCents: t.refundedCents + b.refundedCents, netCents: t.netCents + b.netCents, taxCents: t.taxCents + b.taxCents, shippingCents: t.shippingCents + b.shippingCents, discountCents: t.discountCents + b.discountCents }), empty("total"));
  return { from: r.from, to: r.to, group, timezone: r.timezone, totals: { ...totals, averageOrderCents: totals.orders ? Math.round(totals.grossCents / totals.orders) : 0 }, series };
}

/** Best sellers. Revenue is the item price x quantity, before any coupon or points discount on the whole order. */
export async function topProducts(r: Range, limit: number) {
  const rows = await Order.aggregate<{ _id: unknown; name: string; units: number; orders: number; revenueCents: number }>([
    { $match: paidMatch(r) },
    { $unwind: "$items" },
    { $group: { _id: "$items.product", name: { $last: "$items.name" }, units: { $sum: "$items.quantity" }, orders: { $sum: 1 }, revenueCents: { $sum: "$items.lineTotalCents" } } },
    { $sort: { revenueCents: -1, units: -1 } },
    { $limit: limit },
  ]);
  return { from: r.from, to: r.to, products: rows.map((x) => ({ productId: String(x._id), name: x.name, units: x.units, orders: x.orders, revenueCents: x.revenueCents })) };
}

export async function totalsOnly(r: Range) {
  const [a] = await Order.aggregate<{ orders: number; grossCents: number; refundedCents: number }>([
    { $match: paidMatch(r) },
    { $group: { _id: null, orders: { $sum: 1 }, grossCents: { $sum: "$totals.totalCents" }, refundedCents: { $sum: "$refundedCents" } } },
  ]);
  const orders = a?.orders ?? 0, gross = a?.grossCents ?? 0, ref = a?.refundedCents ?? 0;
  return { orders, grossCents: gross, refundedCents: ref, netCents: gross - ref, averageOrderCents: orders ? Math.round(gross / orders) : 0 };
}

export const orderExportFilter = (r: Range) => paidMatch(r) as QueryFilter<IOrder>;

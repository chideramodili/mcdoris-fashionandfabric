import { csvLine, csvResponse } from "@/lib/csv";
import { connectDb } from "@/lib/db";
import { route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { orderExportFilter, parseRange } from "@/lib/reports";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { localParts } from "@/lib/time";
import { audit } from "@/lib/audit";
import { Order, type IOrder } from "@/models/Order";

export const dynamic = "force-dynamic";
const dollars = (c: number) => (c / 100).toFixed(2);

/** A spreadsheet of paid orders for the accountant: ?from=&to=  (CSV download, max 20,000 orders). Recorded in the audit log. */
export const GET = route(async (req) => {
  const actor = await requireStaff(req, { roles: rolesFor("reports.view") });
  const q = req.nextUrl.searchParams;
  await connectDb();
  const tz = (await getSettings()).booking.timezone;
  const range = parseRange(q.get("from"), q.get("to"), tz);
  const orders = await Order.find(orderExportFilter(range)).sort({ "payment.paidAt": 1 }).limit(20000).lean<IOrder[]>();
  await audit(req, actor, "report.export_orders", { entity: "report", entityId: `${range.from}..${range.to}`, after: { rows: orders.length } });
  const head = ["order", "paid_date", "customer_email", "items", "subtotal", "discount", "points_discount", "shipping", "tax", "total", "refunded", "net", "payment_status", "fulfilment", "coupon"];
  const lines = [csvLine(head)];
  for (const o of orders) {
    const t = o.totals;
    lines.push(csvLine([o.number, o.payment.paidAt ? localParts(o.payment.paidAt, tz).date : "", o.contact.email, o.items.reduce((n, i) => n + i.quantity, 0), dollars(t.subtotalCents), dollars(t.discountCents), dollars(t.loyaltyDiscountCents ?? 0), dollars(t.shippingCents), dollars(t.taxCents), dollars(t.totalCents), dollars(o.refundedCents), dollars(t.totalCents - o.refundedCents), o.paymentStatus, o.fulfilmentStatus, o.coupon?.code ?? ""]));
  }
  return csvResponse(`orders_${range.from}_to_${range.to}.csv`, lines);
});

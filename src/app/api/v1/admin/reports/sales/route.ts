import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { groupSchema, parseRange, salesReport } from "@/lib/reports";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** ?from=2026-12-01&to=2026-12-31&group=day|week|month  (dates in the shop's own time; default: last 30 days). All money in cents. */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("reports.view") });
  const q = req.nextUrl.searchParams;
  await connectDb();
  const tz = (await getSettings()).booking.timezone;
  const range = parseRange(q.get("from"), q.get("to"), tz);
  const group = groupSchema.catch("day").parse(q.get("group") ?? undefined);
  return json(await salesReport(range, group));
});

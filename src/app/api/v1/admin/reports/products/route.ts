import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { parseRange, topProducts } from "@/lib/reports";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Best sellers: ?from=&to=&limit=10 (max 50). */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("reports.view") });
  const q = req.nextUrl.searchParams;
  const limit = Math.min(50, Math.max(1, Number.parseInt(q.get("limit") ?? "10", 10) || 10));
  await connectDb();
  const range = parseRange(q.get("from"), q.get("to"), (await getSettings()).booking.timezone);
  return json(await topProducts(range, limit));
});

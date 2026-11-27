import { connectDb } from "@/lib/db";
import { dashboard } from "@/lib/dashboard";
import { json, route } from "@/lib/errors";
import { can, rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** The admin home screen in one call: work to do, low stock, bookings, recent orders, and (owner/manager only) sales figures. */
export const GET = route(async (req) => {
  const actor = await requireStaff(req, { roles: rolesFor("dashboard.view") });
  await connectDb();
  const tz = (await getSettings()).booking.timezone;
  return json(await dashboard(tz, can(actor.role, "reports.view")));
});

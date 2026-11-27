import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { serviceUpdate } from "@/lib/booking-schemas";
import { adminService } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Service } from "@/models/Service";

export const dynamic = "force-dynamic";

/** Edit a service. Changes apply to new bookings only; existing bookings keep the name, time and price they were made with. Switch off with { active: false }. */
export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("services.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Service not found.");
  const body = await readJson(req, serviceUpdate);
  await connectDb();
  const s = await Service.findById(id);
  if (!s) throw new ApiError(404, "NOT_FOUND", "Service not found.");
  const before = adminService(s.toObject());
  for (const [k, v] of Object.entries(body)) if (v !== undefined) s.set(k, v === null ? undefined : v);
  await s.save();
  await audit(req, actor, "service.update", { entity: "service", entityId: s.slug, before, after: adminService(s.toObject()) });
  return json({ service: adminService(s.toObject()) });
});

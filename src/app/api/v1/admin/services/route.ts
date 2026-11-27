import { assertCsrf } from "@/lib/csrf";
import { serviceCreate } from "@/lib/booking-schemas";
import { adminService, ensureDefaultServices } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { dropNulls } from "@/lib/util";
import { audit } from "@/lib/audit";
import { Service, type IService } from "@/models/Service";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("bookings.read") });
  await ensureDefaultServices();
  await connectDb();
  const list = await Service.find().sort({ sortOrder: 1, createdAt: 1 }).lean<IService[]>();
  return json({ services: list.map(adminService) });
});

export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("services.write") });
  const body = await readJson(req, serviceCreate);
  await connectDb();
  if (await Service.exists({ slug: body.slug })) throw new ApiError(409, "DUPLICATE", "A service with this address already exists.", { slug: "Already in use" });
  const created = await Service.create(dropNulls(body));
  await audit(req, actor, "service.create", { entity: "service", entityId: created.slug, after: adminService(created.toObject()) });
  return json({ service: adminService(created.toObject()) }, { status: 201 });
});

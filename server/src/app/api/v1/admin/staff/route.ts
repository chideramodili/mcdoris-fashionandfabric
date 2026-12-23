import { requireStaffManagement } from "@/lib/staff-lock";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, hashPassword } from "@/lib/password";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { STAFF_ROLES, User } from "@/models/User";

export const dynamic = "force-dynamic";

const staffView = (u: { _id: unknown; email: string; name: string; phone?: string; role: string; status: string; mustChangePassword?: boolean; lastLoginAt?: Date; createdAt: Date }) => ({
  id: String(u._id),
  email: u.email,
  name: u.name,
  phone: u.phone ?? null,
  role: u.role,
  status: u.status,
  mustChangePassword: u.mustChangePassword ?? false,
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  createdAt: u.createdAt.toISOString(),
});

export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("staff.view") });
  await connectDb();
  const users = await User.find({ role: { $in: STAFF_ROLES } }).sort({ createdAt: 1 }).lean();
  return json({ items: users.map(staffView) });
});

const createSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    role: z.enum(STAFF_ROLES),
    // One-time password the owner gives the new person. They must change it at first sign-in.
    temporaryPassword: z.string().min(12, "At least 12 characters").max(PASSWORD_MAX),
  })
  .strict();

export const POST = route(async (req) => {
  requireStaffManagement();
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("staff.manage") });
  const body = await readJson(req, createSchema);
  await connectDb();

  if (await User.exists({ email: body.email })) {
    throw new ApiError(409, "EMAIL_TAKEN", "An account with this email already exists.", { email: "Already in use" });
  }
  let created;
  try {
    created = await User.create({
      name: body.name,
      email: body.email,
      role: body.role,
      emailVerified: true,
      mustChangePassword: true,
      passwordHash: await hashPassword(body.temporaryPassword),
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new ApiError(409, "EMAIL_TAKEN", "An account with this email already exists.", { email: "Already in use" });
    }
    throw err;
  }
  await audit(req, actor, "staff.create", { entity: "user", entityId: String(created._id), after: { email: created.email, role: created.role } });
  return json({ user: staffView(created) }, { status: 201 });
});

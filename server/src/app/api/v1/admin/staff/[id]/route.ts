import { requireStaffManagement } from "@/lib/staff-lock";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, hashPassword } from "@/lib/password";
import { rolesFor } from "@/lib/permissions";
import { requireStaff, revokeSessions } from "@/lib/session";
import { audit } from "@/lib/audit";
import { STAFF_ROLES, User } from "@/models/User";

export const dynamic = "force-dynamic";

const patchSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    role: z.enum(STAFF_ROLES).optional(),
    status: z.enum(["active", "disabled"]).optional(),
    // Owner can issue a new one-time password (forgotten password). Forces a change at next sign-in.
    resetPassword: z.string().min(12).max(PASSWORD_MAX).optional(),
  })
  .strict();

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  requireStaffManagement();
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("staff.manage") });
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "NOT_FOUND", "Staff member not found.");
  const body = await readJson(req, patchSchema);

  await connectDb();
  const target = await User.findById(id);
  if (!target || target.role === "customer") throw new ApiError(404, "NOT_FOUND", "Staff member not found.");

  const isSelf = String(target._id) === String(actor._id);
  const losesOwner = target.role === "owner" && ((body.role && body.role !== "owner") || body.status === "disabled");
  if (isSelf && (body.role || body.status)) {
    throw new ApiError(403, "FORBIDDEN", "You cannot change your own role or disable yourself.");
  }
  if (losesOwner) {
    const otherOwners = await User.countDocuments({ role: "owner", status: "active", _id: { $ne: target._id } });
    if (otherOwners === 0) throw new ApiError(409, "LAST_OWNER", "There must always be at least one active owner.");
  }

  const before = { name: target.name, role: target.role, status: target.status };
  if (body.name) target.name = body.name;
  if (body.role) target.role = body.role;
  if (body.status) target.status = body.status;
  if (body.resetPassword) {
    target.passwordHash = await hashPassword(body.resetPassword);
    target.mustChangePassword = true;
  }
  await target.save();

  // Any change to access takes effect immediately: sign them out everywhere.
  if (body.role || body.status === "disabled" || body.resetPassword) await revokeSessions(target._id);

  await audit(req, actor, "staff.update", {
    entity: "user",
    entityId: String(target._id),
    before,
    after: { name: target.name, role: target.role, status: target.status, passwordReset: Boolean(body.resetPassword) },
  });
  return json({
    user: { id: String(target._id), email: target.email, name: target.name, role: target.role, status: target.status },
  });
});

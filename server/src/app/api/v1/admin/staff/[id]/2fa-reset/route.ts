import { requireStaffManagement } from "@/lib/staff-lock";
import { Types } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff, revokeSessions } from "@/lib/session";
import { audit } from "@/lib/audit";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** Owner only: a staff member lost their phone and recovery codes. Switches their two-step sign-in off and signs them out everywhere; they can set it up again after signing in. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  requireStaffManagement();
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("staff.manage") });
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "NOT_FOUND", "Staff member not found.");
  await connectDb();
  const target = await User.findById(id).select("+twoFactor");
  if (!target || target.role === "customer") throw new ApiError(404, "NOT_FOUND", "Staff member not found.");
  if (!target.twoFactor?.enabled) throw new ApiError(409, "NOT_ENABLED", "Two-step sign-in is not on for this person.");
  await User.updateOne({ _id: target._id }, { $unset: { twoFactor: "" } });
  await revokeSessions(target._id);
  await audit(req, actor, "auth.2fa_reset", { entity: "user", entityId: String(target._id), after: { email: target.email } });
  return json({ ok: true });
});

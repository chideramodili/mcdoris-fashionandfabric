import { z } from "zod";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, hashPassword, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaff, revokeSessions, sessionToken } from "@/lib/session";
import { audit } from "@/lib/audit";
import { User, publicUser } from "@/models/User";

export const dynamic = "force-dynamic";

export const STAFF_PASSWORD_MIN = 12;

const schema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX),
  newPassword: z.string().min(STAFF_PASSWORD_MIN, `Password must be at least ${STAFF_PASSWORD_MIN} characters`).max(PASSWORD_MAX),
});

export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { allowPasswordChange: true });
  await rateLimit("admin-change-password", String(actor._id), 5, 15 * 60);
  const { currentPassword, newPassword } = await readJson(req, schema);
  if (currentPassword === newPassword) {
    throw new ApiError(422, "VALIDATION_ERROR", "Choose a different password.", { newPassword: "Must differ from the current password" });
  }

  await connectDb();
  const user = await User.findById(actor._id).select("+passwordHash");
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ApiError(403, "INVALID_CREDENTIALS", "Current password is incorrect.", { currentPassword: "Incorrect" });
  }

  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  await user.save();
  // Sign out every other device, keep this one.
  await revokeSessions(user._id, sessionToken(req, "admin"));
  await audit(req, user, "auth.admin_password_changed");
  return json({ user: publicUser(user) });
});

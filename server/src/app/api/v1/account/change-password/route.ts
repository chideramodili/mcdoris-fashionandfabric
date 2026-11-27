import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, PASSWORD_MIN, hashPassword, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { requireUser, revokeSessions, sessionToken } from "@/lib/session";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    currentPassword: z.string().min(1).max(PASSWORD_MAX),
    newPassword: z.string().min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`).max(PASSWORD_MAX),
  })
  .strict();

/** Signed-in customer changes their password. Every other device is signed out; this one stays signed in. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const user = await requireUser(req);
  await rateLimit("change-password", String(user._id), 5, 15 * 60);
  const { currentPassword, newPassword } = await readJson(req, schema);
  await connectDb();
  const full = await User.findById(user._id).select("+passwordHash");
  if (!full || !(await verifyPassword(currentPassword, full.passwordHash))) {
    throw new ApiError(400, "WRONG_PASSWORD", "Your current password is not correct.", { currentPassword: "Incorrect password" });
  }
  if (currentPassword === newPassword) {
    throw new ApiError(422, "VALIDATION_ERROR", "Some fields are invalid.", { newPassword: "Choose a different password" });
  }
  full.passwordHash = await hashPassword(newPassword);
  await full.save();
  await revokeSessions(user._id, sessionToken(req, "customer"));
  await audit(req, user, "account.password_change");
  return json({ ok: true });
});

import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, PASSWORD_MIN, hashPassword } from "@/lib/password";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { revokeSessions } from "@/lib/session";
import { audit } from "@/lib/audit";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    token: z.string().min(20).max(200),
    newPassword: z.string().min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`).max(PASSWORD_MAX),
  })
  .strict();

export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("reset-password", clientIp(req), 10, 15 * 60);
  const { token, newPassword } = await readJson(req, schema);
  const userId = await consumeAuthToken(token, "reset_password");
  if (!userId) throw new ApiError(400, "INVALID_TOKEN", "This link is invalid or has expired. Please request a new one.");

  await connectDb();
  const user = await User.findById(userId).select("+passwordHash");
  if (!user || user.role !== "customer" || user.status !== "active") {
    throw new ApiError(400, "INVALID_TOKEN", "This link is invalid or has expired. Please request a new one.");
  }
  user.passwordHash = await hashPassword(newPassword);
  user.emailVerified = true; // they just proved they control this inbox
  user.failedLogins = 0;
  user.lockUntil = undefined;
  await user.save();
  await revokeSessions(user._id); // anyone signed in with the old password is signed out
  await audit(req, user, "auth.password_reset");
  return json({ ok: true });
});

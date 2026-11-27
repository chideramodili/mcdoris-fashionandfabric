import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createSession, setSessionCookie } from "@/lib/session";
import { audit } from "@/lib/audit";
import { readChallenge } from "@/lib/two-factor";
import { consumeSecondFactor, secondFactor } from "@/lib/two-factor-flow";
import { User, publicUser } from "@/models/User";
import { z } from "zod";

export const dynamic = "force-dynamic";

const schema = z.object({ challenge: z.string().min(20).max(500) }).strict().and(secondFactor);

/**
 * Step 2 of staff sign-in, only for people with two-step sign-in switched on.
 * Body: { challenge (from the login answer), and either code (6 digits from the app) or recoveryCode }.
 * On success you are signed in exactly as after a normal login. At most 6 wrong tries per person per 15 minutes.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  const body = await readJson(req, schema);
  await rateLimit("2fa-ip", clientIp(req), 30, 15 * 60);
  const wrong = new ApiError(401, "INVALID_CODE", "That code is not right. Check the app and try again.");
  const userId = readChallenge(body.challenge);
  if (!userId) throw new ApiError(401, "CHALLENGE_EXPIRED", "Please enter your email and password again.");
  await rateLimit("2fa-user", userId, 6, 15 * 60);
  await connectDb();
  const user = await User.findById(userId).select("+twoFactor");
  if (!user || user.status !== "active" || user.role === "customer" || !user.twoFactor?.enabled) throw wrong;
  const ok = await consumeSecondFactor(user, { code: body.code, recoveryCode: body.recoveryCode });
  if (!ok) {
    await audit(req, user, "auth.admin_2fa_failed");
    throw wrong;
  }
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  const { token, expiresAt } = await createSession(req, user._id, "admin");
  await audit(req, user, body.recoveryCode ? "auth.admin_login_recovery_code" : "auth.admin_login");
  const left = body.recoveryCode ? Math.max(0, (user.twoFactor.recoveryHashes?.length ?? 1) - 1) : undefined;
  const res = json({ user: publicUser(user), ...(left !== undefined && { recoveryCodesLeft: left }) });
  setSessionCookie(res, "admin", token, expiresAt);
  return res;
});

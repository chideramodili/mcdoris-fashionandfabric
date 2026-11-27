import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { newRecoveryCodes } from "@/lib/two-factor";
import { codeOnly } from "@/lib/two-factor-flow";
import { consumeSecondFactor } from "@/lib/two-factor-flow";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({ password: z.string().min(1).max(PASSWORD_MAX) }).strict().and(codeOnly);

/** Make 8 new recovery codes (the old ones stop working). Needs your password and a current app code. Shown once. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const me = await requireStaff(req);
  await rateLimit("2fa-recovery", String(me._id), 6, 15 * 60);
  const body = await readJson(req, schema);
  await connectDb();
  const u = await User.findById(me._id).select("+passwordHash +twoFactor");
  if (!u || !u.twoFactor?.enabled) throw new ApiError(409, "NOT_ENABLED", "Two-step sign-in is not on.");
  if (!(await verifyPassword(body.password, u.passwordHash))) throw new ApiError(401, "INVALID_PASSWORD", "That password is not right.");
  if (!(await consumeSecondFactor(u, { code: body.code }))) throw new ApiError(401, "INVALID_CODE", "That code is not right.");
  const { codes, hashes } = newRecoveryCodes();
  await User.updateOne({ _id: u._id }, { $set: { "twoFactor.recoveryHashes": hashes } });
  await audit(req, u, "auth.2fa_recovery_regenerated");
  return json({ recoveryCodes: codes });
});

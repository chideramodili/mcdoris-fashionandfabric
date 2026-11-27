import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { consumeSecondFactor, secondFactor } from "@/lib/two-factor-flow";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({ password: z.string().min(1).max(PASSWORD_MAX) }).strict().and(secondFactor);

/** Switch it off: needs your password AND a current code (or a recovery code). */
export const POST = route(async (req) => {
  assertCsrf(req);
  const me = await requireStaff(req);
  await rateLimit("2fa-disable", String(me._id), 6, 15 * 60);
  const body = await readJson(req, schema);
  await connectDb();
  const u = await User.findById(me._id).select("+passwordHash +twoFactor");
  if (!u || !u.twoFactor?.enabled) throw new ApiError(409, "NOT_ENABLED", "Two-step sign-in is not on.");
  if (!(await verifyPassword(body.password, u.passwordHash))) throw new ApiError(401, "INVALID_PASSWORD", "That password is not right.");
  if (!(await consumeSecondFactor(u, { code: body.code, recoveryCode: body.recoveryCode }))) throw new ApiError(401, "INVALID_CODE", "That code is not right.");
  await User.updateOne({ _id: u._id }, { $unset: { twoFactor: "" } });
  await audit(req, u, "auth.2fa_disabled");
  return json({ enabled: false });
});

import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({ token: z.string().min(20).max(200) }).strict();

/** The /verify-email?token=... page sends the token from the emailed link here. */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("verify-email", clientIp(req), 20, 15 * 60);
  const { token } = await readJson(req, schema);
  const userId = await consumeAuthToken(token, "verify_email");
  if (!userId) throw new ApiError(400, "INVALID_TOKEN", "This link is invalid or has expired. Please request a new one.");
  await connectDb();
  const user = await User.findByIdAndUpdate(userId, { $set: { emailVerified: true } }, { new: true });
  if (user) await audit(req, user, "auth.email_verified");
  return json({ ok: true });
});

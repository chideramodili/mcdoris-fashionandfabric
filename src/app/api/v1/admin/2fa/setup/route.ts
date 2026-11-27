import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { encryptSecret, newSecret, otpauthUrl } from "@/lib/two-factor";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/**
 * Step 1 of switching on two-step sign-in. Needs your password. Returns the secret (to type in by hand) and an `otpauthUrl` (draw it as a QR code
 * in the browser, never send it to a third-party QR service). Nothing is switched on until POST /admin/2fa/enable succeeds.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  const me = await requireStaff(req);
  await rateLimit("2fa-setup", String(me._id), 10, 15 * 60);
  const { password } = await readJson(req, z.object({ password: z.string().min(1).max(PASSWORD_MAX) }).strict());
  await connectDb();
  const u = await User.findById(me._id).select("+passwordHash +twoFactor");
  if (!u || !(await verifyPassword(password, u.passwordHash))) throw new ApiError(401, "INVALID_PASSWORD", "That password is not right.");
  if (u.twoFactor?.enabled) throw new ApiError(409, "ALREADY_ENABLED", "Two-step sign-in is already on. Switch it off first to set it up again.");
  const secret = newSecret();
  await User.updateOne({ _id: u._id }, { $set: { "twoFactor.pendingSecretEnc": encryptSecret(secret), "twoFactor.enabled": false } });
  const issuer = (await getSettings()).store.name;
  return json({ secret, otpauthUrl: otpauthUrl(issuer, u.email, secret) });
});

import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { decryptSecret, newRecoveryCodes, stepAt, verifyTotp } from "@/lib/two-factor";
import { codeOnly } from "@/lib/two-factor-flow";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** Step 2: type the 6-digit code the app shows. If right, two-step sign-in is ON and you get 8 recovery codes. They are shown this one time only. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const me = await requireStaff(req);
  await rateLimit("2fa-enable", String(me._id), 10, 15 * 60);
  const { code } = await readJson(req, codeOnly);
  await connectDb();
  const u = await User.findById(me._id).select("+twoFactor");
  if (u?.twoFactor?.enabled) throw new ApiError(409, "ALREADY_ENABLED", "Two-step sign-in is already on.");
  if (!u?.twoFactor?.pendingSecretEnc) throw new ApiError(409, "NOT_STARTED", "Start the setup first.");
  const step = verifyTotp(decryptSecret(u.twoFactor.pendingSecretEnc), code, new Date());
  if (step === null) throw new ApiError(422, "INVALID_CODE", "That code is not right. Check the app and try again.", { code: "Not right" });
  const { codes, hashes } = newRecoveryCodes();
  await User.updateOne(
    { _id: u._id },
    { $set: { twoFactor: { enabled: true, secretEnc: u.twoFactor.pendingSecretEnc, recoveryHashes: hashes, enabledAt: new Date(), lastStep: step || stepAt(new Date()) } } },
  );
  await audit(req, u, "auth.2fa_enabled");
  return json({ enabled: true, recoveryCodes: codes });
});

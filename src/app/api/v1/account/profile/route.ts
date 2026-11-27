import { assertCsrf } from "@/lib/csrf";
import { profileUpdate } from "@/lib/account-schemas";
import { connectDb } from "@/lib/db";
import { json, readJson, route } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/session";
import { optBackIn } from "@/lib/unsubscribe";
import { User, publicUser } from "@/models/User";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return json({ user: publicUser(user) });
});

/** Name, phone, language and marketing consent. Email and role cannot be changed here. */
export const PATCH = route(async (req) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const body = await readJson(req, profileUpdate);
  await connectDb();
  const $set: Record<string, unknown> = {};
  const $unset: Record<string, 1> = {};
  if (body.name !== undefined) $set.name = body.name;
  if (body.language !== undefined) $set.language = body.language;
  if (body.marketingConsent !== undefined) $set.marketingConsent = body.marketingConsent;
  if (body.phone !== undefined) {
    if (body.phone === null || body.phone === "") $unset.phone = 1;
    else $set.phone = body.phone;
  }
  const updated = await User.findByIdAndUpdate(
    user._id,
    { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) },
    { new: true, runValidators: true },
  );
  if (body.marketingConsent === true) await optBackIn(user.email);
  await audit(req, user, "account.profile_update", { entity: "user", entityId: String(user._id) });
  return json({ user: publicUser(updated ?? user) });
});

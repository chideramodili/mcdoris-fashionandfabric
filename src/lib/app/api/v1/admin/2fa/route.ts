import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { requireStaff } from "@/lib/session";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** Is two-step sign-in on for me? */
export const GET = route(async (req) => {
  const me = await requireStaff(req, { allowPasswordChange: true });
  await connectDb();
  const u = await User.findById(me._id).select("+twoFactor").lean();
  return json({ enabled: !!u?.twoFactor?.enabled, enabledAt: u?.twoFactor?.enabledAt?.toISOString() ?? null, recoveryCodesLeft: u?.twoFactor?.enabled ? (u.twoFactor.recoveryHashes?.length ?? 0) : 0 });
});

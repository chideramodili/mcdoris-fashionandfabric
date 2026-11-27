import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { requireStaff } from "@/lib/session";
import { User, publicUser } from "@/models/User";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const user = await requireStaff(req, { allowPasswordChange: true });
  await connectDb();
  const tf = await User.findById(user._id).select("+twoFactor").lean();
  return json({ user: { ...publicUser(user), twoFactorEnabled: !!tf?.twoFactor?.enabled } });
});

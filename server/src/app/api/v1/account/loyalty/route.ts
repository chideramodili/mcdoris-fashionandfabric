import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/session";
import { LoyaltyEntry } from "@/models/LoyaltyEntry";

export const dynamic = "force-dynamic";

/** Points balance, the rules, and the latest 50 movements. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const settings = await getSettings();
  await connectDb();
  const entries = await LoyaltyEntry.find({ user: user._id }).sort({ createdAt: -1 }).limit(50).lean();
  const l = settings.loyalty;
  return json({
    enabled: l.enabled,
    balance: user.loyaltyPoints ?? 0,
    rules: { pointsPerDollar: l.pointsPerDollar, centsPerPoint: l.centsPerPoint, minRedeemPoints: l.minRedeemPoints, maxRedeemPercent: l.maxRedeemPercent },
    history: entries.map((e) => ({ at: e.createdAt.toISOString(), type: e.type, points: e.points, orderNumber: e.orderNumber ?? null, note: e.note ?? null })),
  });
});

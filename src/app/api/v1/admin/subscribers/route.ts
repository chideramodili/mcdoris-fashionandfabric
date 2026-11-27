import { csvLine, csvResponse } from "@/lib/csv";
import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Subscriber, SUBSCRIBER_STATUSES, type ISubscriber } from "@/models/Subscriber";

export const dynamic = "force-dynamic";

const row = (s: ISubscriber) => ({ id: String(s._id), email: s.email, status: s.status, language: s.language, source: s.source ?? null, confirmedAt: s.confirmedAt?.toISOString() ?? null, unsubscribedAt: s.unsubscribedAt?.toISOString() ?? null, createdAt: s.createdAt.toISOString() });

/** ?status=confirmed|pending|unsubscribed  ?q=email-start  ?page ?limit  ?format=csv (all matching rows as a download) */
export const GET = route(async (req) => {
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.read") });
  const q = req.nextUrl.searchParams;
  const status = q.get("status");
  const prefix = (q.get("q") ?? "").trim().toLowerCase().replace(/[^a-z0-9@._+-]/g, "");
  const filter: Record<string, unknown> = {};
  if (status && (SUBSCRIBER_STATUSES as readonly string[]).includes(status)) filter.status = status;
  if (prefix) filter.email = { $regex: `^${prefix.replace(/[.+]/g, "\\$&")}` };
  await connectDb();
  if (q.get("format") === "csv") {
    const all = await Subscriber.find(filter).sort({ createdAt: -1 }).limit(50000).lean<ISubscriber[]>();
    await audit(req, actor, "newsletter.export", { entity: "subscribers", entityId: String(all.length) });
    return csvResponse("subscribers.csv", ["email,status,language,source,confirmed_at", ...all.map((s) => csvLine([s.email, s.status, s.language, s.source, s.confirmedAt?.toISOString()]))]);
  }
  const page = Math.max(1, Number.parseInt(q.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(q.get("limit") ?? "50", 10) || 50));
  const [list, total, grouped] = await Promise.all([
    Subscriber.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean<ISubscriber[]>(),
    Subscriber.countDocuments(filter),
    Subscriber.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const counts = { pending: 0, confirmed: 0, unsubscribed: 0, ...Object.fromEntries(grouped.map((g) => [g._id, g.n])) };
  return json({ items: list.map(row), page, limit, total, counts });
});

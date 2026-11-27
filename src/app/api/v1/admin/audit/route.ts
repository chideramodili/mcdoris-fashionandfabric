import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { AuditLog, type IAuditLog } from "@/models/AuditLog";

export const dynamic = "force-dynamic";
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Who did what, newest first. Filters: ?actor=email-start &action=order.  (starts with) &entity=order &entityId= &from=2026-12-01T00:00:00Z &to= &page &limit(max 100). Entries can never be edited or deleted. */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("audit.view") });
  const q = req.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};
  const actor = (q.get("actor") ?? "").trim().toLowerCase().slice(0, 100);
  const action = (q.get("action") ?? "").trim().slice(0, 60);
  if (actor) filter.actorEmail = { $regex: `^${esc(actor)}` };
  if (action) filter.action = { $regex: `^${esc(action)}` };
  if (q.get("entity")) filter.entity = q.get("entity")!.slice(0, 40);
  if (q.get("entityId")) filter.entityId = q.get("entityId")!.slice(0, 80);
  const from = q.get("from"), to = q.get("to");
  if (from || to) {
    const range: Record<string, Date> = {};
    for (const [k, v] of [["$gte", from], ["$lt", to]] as const) {
      if (!v) continue;
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) throw new ApiError(422, "VALIDATION_ERROR", "Dates must look like 2026-12-01T00:00:00Z.", { [k === "$gte" ? "from" : "to"]: "Invalid date" });
      range[k] = d;
    }
    filter.createdAt = range;
  }
  const page = Math.max(1, Number.parseInt(q.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(q.get("limit") ?? "50", 10) || 50));
  await connectDb();
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean<IAuditLog[]>(),
    AuditLog.countDocuments(filter),
  ]);
  return json({
    items: items.map((a) => ({ id: String((a as unknown as { _id: unknown })._id), at: a.createdAt.toISOString(), actor: a.actorEmail ?? null, action: a.action, entity: a.entity ?? null, entityId: a.entityId ?? null, before: a.before ?? null, after: a.after ?? null, ip: a.ip ?? null })),
    page, limit, total,
  });
});

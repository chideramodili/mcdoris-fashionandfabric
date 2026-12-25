import { assertCsrf } from "@/lib/csrf";
import { adminContent, contentCreate, isKind, KEYED_KINDS, kindSchemas } from "@/lib/content";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Content, type IContent } from "@/models/Content";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ kind: string }> };

const kindOr404 = async (ctx: Ctx) => {
  const { kind } = await ctx.params;
  if (!isKind(kind)) throw new ApiError(404, "NOT_FOUND", "Unknown content type. Use page, post, faq, banner, gallery, job, testimonial, deal, appointment or order_whatsapp.");
  return kind;
};

/** Everything of one kind, including switched-off items, with both languages. */
export const GET = route<Ctx>(async (req, ctx) => {
  await requireStaff(req, { roles: rolesFor("content.read") });
  const kind = await kindOr404(ctx);
  await connectDb();
  const list = await Content.find({ kind }).sort({ sortOrder: 1, createdAt: -1 }).limit(500).lean<IContent[]>();
  return json({ items: list.map(adminContent) });
});

/** Create. `data` depends on the kind (see API_CONTRACT 9g). Pages and posts need a `key` (their address). */
export const POST = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("content.write") });
  const kind = await kindOr404(ctx);
  const body = await readJson(req, contentCreate);
  const data = kindSchemas[kind].parse(body.data) as Record<string, unknown>;
  if (KEYED_KINDS.includes(kind) && !body.key) throw new ApiError(422, "VALIDATION_ERROR", "This needs an address (key).", { key: "Required" });
  if (!KEYED_KINDS.includes(kind) && body.key) throw new ApiError(422, "VALIDATION_ERROR", "Only pages and posts have an address.", { key: "Not allowed" });
  await connectDb();
  if (body.key && (await Content.exists({ kind, key: body.key }))) throw new ApiError(409, "DUPLICATE", "An item with this address already exists.", { key: "Already in use" });
  const startsAt = body.startsAt ? new Date(body.startsAt) : undefined;
  const endsAt = body.endsAt ? new Date(body.endsAt) : undefined;
  if (startsAt && endsAt && endsAt <= startsAt) throw new ApiError(422, "VALIDATION_ERROR", "Some fields are invalid.", { endsAt: "Must be after the start date" });
  const created = await Content.create({ kind, key: body.key, data, active: body.active, sortOrder: body.sortOrder, startsAt, endsAt, updatedBy: actor.email });
  await audit(req, actor, "content.create", { entity: `content:${kind}`, entityId: String(created._id) });
  return json({ item: adminContent(created.toObject()) }, { status: 201 });
});

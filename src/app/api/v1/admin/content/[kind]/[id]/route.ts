import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { adminContent, contentUpdate, isKind, kindSchemas } from "@/lib/content";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Content } from "@/models/Content";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ kind: string; id: string }> };
const notFound = () => new ApiError(404, "NOT_FOUND", "Item not found.");

async function load(ctx: Ctx) {
  const { kind, id } = await ctx.params;
  if (!isKind(kind) || !isValidObjectId(id)) throw notFound();
  await connectDb();
  const item = await Content.findOne({ _id: id, kind });
  if (!item) throw notFound();
  return { kind, item };
}

/** Change an item. `data`, when sent, replaces the whole content (send everything, both languages). Switch off with { active: false }. */
export const PATCH = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("content.write") });
  const { kind, item } = await load(ctx);
  const body = await readJson(req, contentUpdate);
  if (body.data !== undefined) item.set("data", kindSchemas[kind].parse(body.data));
  if (body.active !== undefined) item.active = body.active;
  if (body.sortOrder !== undefined) item.sortOrder = body.sortOrder;
  if (body.startsAt !== undefined) item.set("startsAt", body.startsAt ? new Date(body.startsAt) : undefined);
  if (body.endsAt !== undefined) item.set("endsAt", body.endsAt ? new Date(body.endsAt) : undefined);
  if (item.startsAt && item.endsAt && item.endsAt <= item.startsAt) throw new ApiError(422, "VALIDATION_ERROR", "Some fields are invalid.", { endsAt: "Must be after the start date" });
  item.updatedBy = actor.email;
  await item.save();
  await audit(req, actor, "content.update", { entity: `content:${kind}`, entityId: String(item._id) });
  return json({ item: adminContent(item.toObject()) });
});

export const DELETE = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("content.write") });
  const { kind, item } = await load(ctx);
  await item.deleteOne();
  await audit(req, actor, "content.delete", { entity: `content:${kind}`, entityId: String(item._id), before: item.data });
  return json({ ok: true });
});

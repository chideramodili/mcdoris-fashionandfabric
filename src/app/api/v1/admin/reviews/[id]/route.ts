import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { refreshProductRating, reviewModerate } from "@/lib/reviews";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Review } from "@/models/Review";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const notFound = () => new ApiError(404, "NOT_FOUND", "Review not found.");

/** Approve, reject or return to pending; optionally add a public reply from the shop (null removes it). The product's star rating updates automatically. */
export const PATCH = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("reviews.moderate") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound();
  const body = await readJson(req, reviewModerate);
  await connectDb();
  const r = await Review.findById(id);
  if (!r) throw notFound();
  const before = r.status;
  r.status = body.status;
  if (body.shopReply !== undefined) r.set("shopReply", body.shopReply || undefined);
  r.moderatedBy = actor.email;
  await r.save();
  await refreshProductRating(r.product);
  await audit(req, actor, "review.moderate", { entity: "review", entityId: String(r._id), before: { status: before }, after: { status: r.status } });
  return json({ ok: true, status: r.status });
});

/** Permanently remove a review (for abuse). Prefer rejecting, which keeps a record. */
export const DELETE = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("reviews.moderate") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound();
  await connectDb();
  const r = await Review.findByIdAndDelete(id);
  if (!r) throw notFound();
  await refreshProductRating(r.product);
  await audit(req, actor, "review.delete", { entity: "review", entityId: id, before: { status: r.status, body: r.body } });
  return json({ ok: true });
});

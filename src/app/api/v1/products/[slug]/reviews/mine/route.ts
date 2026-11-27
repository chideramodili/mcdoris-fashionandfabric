import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { refreshProductRating } from "@/lib/reviews";
import { requireUser } from "@/lib/session";
import { Product } from "@/models/Product";
import { Review } from "@/models/Review";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ slug: string }> };

/** The signed-in customer's own review of this product (any status), or null. */
export const GET = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { slug } = await ctx.params;
  await connectDb();
  const p = await Product.findOne({ slug }).select("_id").lean();
  const r = p ? await Review.findOne({ product: p._id, user: user._id }).lean() : null;
  return json({ review: r ? { id: String(r._id), status: r.status, rating: r.rating, title: r.title ?? null, body: r.body, verifiedPurchase: r.verifiedPurchase } : null });
});

/** Delete your own review (lets you write a new one). */
export const DELETE = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const { slug } = await ctx.params;
  await connectDb();
  const p = await Product.findOne({ slug }).select("_id").lean();
  if (!p) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  const r = await Review.findOneAndDelete({ product: p._id, user: user._id });
  if (r?.status === "approved") await refreshProductRating(p._id);
  return json({ ok: true });
});

import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { displayName, productSummary, reviewCreate } from "@/lib/reviews";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Order } from "@/models/Order";
import { Product } from "@/models/Product";
import { Review, type IReview } from "@/models/Review";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ slug: string }> };

async function publishedProduct(slug: string) {
  await connectDb();
  const p = await Product.findOne({ slug, status: "published" }).select("_id").lean();
  if (!p) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  return p;
}

/** Approved reviews (newest first) and the rating summary. ?page= (10 per page) */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const product = await publishedProduct(slug);
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page")) || 1);
  const limit = 10;
  const [list, summary] = await Promise.all([
    Review.find({ product: product._id, status: "approved" }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean<IReview[]>(),
    productSummary(product._id),
  ]);
  return json({
    summary,
    page,
    pageSize: limit,
    reviews: list.map((r) => ({ id: String(r._id), author: r.authorName, rating: r.rating, title: r.title ?? null, body: r.body, verifiedPurchase: r.verifiedPurchase, shopReply: r.shopReply ?? null, createdAt: r.createdAt.toISOString() })),
  });
});

/**
 * Write a review (signed in). It is held for moderation and appears once staff approve it. `verifiedPurchase` is decided here
 * from the customer's own paid orders, never from the request. One review per customer per product.
 */
export const POST = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const user = await requireUser(req);
  await rateLimit("review-create", String(user._id), 10, 24 * 60 * 60);
  await rateLimit("review-create-ip", clientIp(req), 20, 24 * 60 * 60);
  const { slug } = await ctx.params;
  const body = await readJson(req, reviewCreate);
  const product = await publishedProduct(slug);

  const bought = await Order.exists({
    paymentStatus: { $in: ["paid", "partially_refunded"] },
    "items.product": product._id,
    $or: user.emailVerified ? [{ user: user._id }, { "contact.email": user.email }] : [{ user: user._id }],
  });
  try {
    const review = await Review.create({ product: product._id, user: user._id, authorName: displayName(user.name), rating: body.rating, title: body.title || undefined, body: body.body, verifiedPurchase: !!bought });
    await audit(req, user, "review.create", { entity: "review", entityId: String(review._id) });
    return json({ review: { id: String(review._id), status: review.status, verifiedPurchase: review.verifiedPurchase } }, { status: 201 });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError(409, "ALREADY_REVIEWED", "You have already reviewed this product.");
    throw err;
  }
});

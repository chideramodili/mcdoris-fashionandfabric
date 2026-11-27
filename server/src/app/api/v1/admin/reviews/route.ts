import type { QueryFilter } from "mongoose";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { Product } from "@/models/Product";
import { Review, type IReview } from "@/models/Review";

export const dynamic = "force-dynamic";

/** Reviews to moderate. ?status=pending|approved|rejected (default pending) &page= */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("reviews.moderate") });
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status") ?? "pending";
  if (!["pending", "approved", "rejected"].includes(status)) throw new ApiError(422, "VALIDATION_ERROR", "Unknown status.", { status: "Invalid" });
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const filter: QueryFilter<IReview> = { status: status as IReview["status"] };
  await connectDb();
  const [list, total, pending] = await Promise.all([
    Review.find(filter).sort({ createdAt: status === "pending" ? 1 : -1 }).skip((page - 1) * 50).limit(50).lean<IReview[]>(),
    Review.countDocuments(filter),
    Review.countDocuments({ status: "pending" }),
  ]);
  const products = await Product.find({ _id: { $in: list.map((r) => r.product) } }).select("name slug").lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  return json({
    reviews: list.map((r) => ({ id: String(r._id), product: { slug: byId.get(String(r.product))?.slug ?? null, name: byId.get(String(r.product))?.name.en ?? "(deleted product)" }, author: r.authorName, rating: r.rating, title: r.title ?? null, body: r.body, verifiedPurchase: r.verifiedPurchase, status: r.status, shopReply: r.shopReply ?? null, createdAt: r.createdAt.toISOString() })),
    page,
    pageSize: 50,
    total,
    pending,
  });
});

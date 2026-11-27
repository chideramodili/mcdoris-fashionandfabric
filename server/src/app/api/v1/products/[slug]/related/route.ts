import { connectDb } from "@/lib/db";
import { parseLang } from "@/lib/catalogue";
import { ApiError, json, route } from "@/lib/errors";
import { productCard } from "@/lib/product-serializers";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const product = await Product.findOne({ slug, status: "published" }).select("category").lean();
  if (!product) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  const related = await Product.find({ status: "published", category: product.category, _id: { $ne: product._id } })
    .sort({ viewCount: -1, _id: 1 })
    .limit(8)
    .lean();
  return json({ items: related.map((p) => productCard(p, lang)) });
});

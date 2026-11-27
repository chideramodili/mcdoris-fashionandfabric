import { connectDb } from "@/lib/db";
import { categoryPath, parseLang } from "@/lib/catalogue";
import { ApiError, json, route } from "@/lib/errors";
import { publicProduct } from "@/lib/product-serializers";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const product = await Product.findOneAndUpdate({ slug, status: "published" }, { $inc: { viewCount: 1 } }, { new: true }).lean();
  if (!product) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  const cats = await Category.find().lean();
  const path = categoryPath(cats, String(product.category), lang);
  const last = path[path.length - 1];
  const category = last ? { id: String(product.category), slug: last.slug, path: path.map((p) => p.name) } : null;
  return json(publicProduct(product, lang, category));
});

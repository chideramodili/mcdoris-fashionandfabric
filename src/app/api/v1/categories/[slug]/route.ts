import { connectDb } from "@/lib/db";
import { buildTree, categoryPath, parseLang, pick } from "@/lib/catalogue";
import { ApiError, json, route } from "@/lib/errors";
import { Category } from "@/models/Category";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const rows = await Category.find({ active: true }).lean();
  const cat = rows.find((r) => r.slug === slug);
  if (!cat) throw new ApiError(404, "NOT_FOUND", "Category not found.");
  const children = rows.filter((r) => String(r.parent) === String(cat._id));
  return json({
    id: String(cat._id),
    slug: cat.slug,
    name: pick(cat.name, lang),
    description: pick(cat.description, lang),
    image: cat.image ?? null,
    breadcrumb: categoryPath(rows, String(cat._id), lang),
    children: buildTree(children.map((c) => ({ ...c, parent: null })), lang),
  });
});

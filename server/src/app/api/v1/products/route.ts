import { z } from "zod";
import type { QueryFilter, SortOrder } from "mongoose";
import { connectDb } from "@/lib/db";
import { descendantIds, parseLang, parsePaging, pick } from "@/lib/catalogue";
import { ApiError, json, route } from "@/lib/errors";
import { productCard } from "@/lib/product-serializers";
import { BADGES, Product, type IProduct } from "@/models/Product";
import { Category } from "@/models/Category";

export const dynamic = "force-dynamic";

const query = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().int().min(0).optional(), // cents
  maxPrice: z.coerce.number().int().min(0).optional(), // cents
  sort: z.enum(["newest", "price_asc", "price_desc", "popular", "rating"]).optional(),
  badge: z.enum(BADGES).optional(),
  inStock: z.enum(["true", "false"]).optional(),
});

const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1 },
  price_asc: { priceCents: 1, _id: 1 },
  price_desc: { priceCents: -1, _id: 1 },
  popular: { viewCount: -1, _id: 1 },
  rating: { ratingAverage: -1, ratingCount: -1, _id: 1 },
};

export const GET = route(async (req) => {
  const sp = req.nextUrl.searchParams;
  const lang = parseLang(sp.get("lang"));
  const { page, limit, skip } = parsePaging(sp);
  const parsed = query.safeParse(Object.fromEntries(sp));
  if (!parsed.success) throw new ApiError(400, "BAD_QUERY", "Invalid search options.");
  const f = parsed.data;

  await connectDb();
  const filter: QueryFilter<IProduct> = { status: "published" };

  if (f.category) {
    const cats = await Category.find({ active: true }).select("_id slug parent").lean();
    const root = cats.find((c) => c.slug === f.category);
    if (!root) return json({ items: [], page, limit, total: 0 });
    filter.category = { $in: descendantIds(cats, String(root._id)) };
  }
  if (f.minPrice !== undefined || f.maxPrice !== undefined) {
    // Filters on the listed (pre-discount) price.
    filter.priceCents = { ...(f.minPrice !== undefined && { $gte: f.minPrice }), ...(f.maxPrice !== undefined && { $lte: f.maxPrice }) };
  }
  if (f.badge) filter.badges = f.badge;
  if (f.inStock === "true") {
    filter.$or = [
      { trackStock: false },
      { stockMode: { $ne: "ready_stock" } },
      { $expr: { $gt: [{ $subtract: ["$stock", "$reservedStock"] }, 0] } },
      { "variants.stock": { $gt: 0 } },
    ];
  }

  let sort: Record<string, SortOrder> = SORTS[f.sort ?? "newest"]!;
  let projection: Record<string, unknown> | undefined;
  if (f.q) {
    filter.$text = { $search: f.q };
    if (!f.sort) {
      projection = { score: { $meta: "textScore" } };
      sort = { score: { $meta: "textScore" } } as unknown as Record<string, SortOrder>;
    }
  }

  const [items, total] = await Promise.all([
    Product.find(filter, projection).sort(sort).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  // Each card says which main category it belongs to (e.g. "Fabrics" for a product in Fabrics > Ankara).
  const allCats = await Category.find({}).select("_id slug name parent").lean();
  const byId = new Map(allCats.map((c) => [String(c._id), c]));
  const topOf = (id: unknown) => {
    let cur = byId.get(String(id));
    const seen = new Set<string>();
    while (cur?.parent && !seen.has(String(cur._id))) {
      seen.add(String(cur._id));
      cur = byId.get(String(cur.parent)) ?? cur;
      if (!cur.parent) break;
    }
    return cur ? { slug: cur.slug, name: pick(cur.name, lang) } : null;
  };
  return json({ items: items.map((p) => productCard(p, lang, topOf(p.category))), page, limit, total });
});

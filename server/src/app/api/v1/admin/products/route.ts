import type { QueryFilter } from "mongoose";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { productCreate } from "@/lib/admin-schemas";
import { parsePaging, slugify } from "@/lib/catalogue";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { adminProduct } from "@/lib/product-serializers";
import { dropNulls } from "@/lib/util";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { checkStockLevels } from "@/lib/stock-alerts";
import { Category } from "@/models/Category";
import { Product, type IProduct } from "@/models/Product";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("catalogue.read") });
  const sp = req.nextUrl.searchParams;
  const { page, limit, skip } = parsePaging(sp, 25);
  await connectDb();

  const filter: QueryFilter<IProduct> = {};
  const status = sp.get("status");
  if (status && ["draft", "published", "archived"].includes(status)) filter.status = status as IProduct["status"];
  const category = sp.get("category");
  if (category && /^[a-f0-9]{24}$/i.test(category)) filter.category = category;
  const q = sp.get("q")?.trim().slice(0, 100);
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ "name.en": { $regex: safe, $options: "i" } }, { "name.es": { $regex: safe, $options: "i" } }, { slug: { $regex: safe, $options: "i" } }, { code: { $regex: safe, $options: "i" } }];
  }
  if (sp.get("lowStock") === "true") {
    filter.trackStock = true;
    filter.stockMode = "ready_stock";
    filter.$expr = { $lte: [{ $subtract: ["$stock", "$reservedStock"] }, "$lowStockThreshold"] };
  }

  const [items, total] = await Promise.all([
    Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  return json({ items: items.map(adminProduct), page, limit, total });
});

export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const body = await readJson(req, productCreate);
  await connectDb();

  if (!(await Category.exists({ _id: body.category }))) {
    throw new ApiError(422, "VALIDATION_ERROR", "Category not found.", { category: "Not found" });
  }
  const baseSlug = body.slug ?? slugify(body.name.en);
  if (!baseSlug) throw new ApiError(422, "VALIDATION_ERROR", "Could not make a web address from that name.", { slug: "Required" });
  // When the web address was made from the name (not typed by staff), a second product with the same name gets "-2", "-3"...
  let slug = baseSlug;
  if (!body.slug) {
    for (let n = 2; n < 50 && (await Product.exists({ slug })); n++) slug = `${baseSlug.slice(0, 76)}-${n}`;
  }

  try {
    const doc = await Product.create({ ...dropNulls(body), slug });
    await checkStockLevels([doc._id], { notify: false });
    await audit(req, actor, "product.create", { entity: "product", entityId: String(doc._id), after: { slug, name: body.name, priceCents: body.priceCents, status: doc.status } });
    return json({ product: adminProduct(doc.toObject()) }, { status: 201 });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError(409, "SLUG_TAKEN", "A product with that web address already exists.", { slug: "Already used" });
    throw err;
  }
});

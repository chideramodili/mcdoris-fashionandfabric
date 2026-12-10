import { Types } from "mongoose";
import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { httpsUrl } from "@/lib/admin-schemas";
import { slugify } from "@/lib/catalogue";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { adminProduct } from "@/lib/product-serializers";
import { checkStockLevels } from "@/lib/stock-alerts";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    name: z.object({ en: z.string().trim().min(1).max(200), es: z.string().trim().max(200).optional() }).strict(),
    code: z.string().trim().min(1).max(40).optional(),
    image: httpsUrl.optional(), // the new item's photo; replaces the copied photos
    stock: z.number().min(0).max(1_000_000).default(0),
  })
  .strict();

/**
 * Copies a product so staff only change what differs (name, photo, code, how much is in stock). The copy starts as a
 * draft with its own stock, no reviews and no views. Sizes/colours are copied too, with stock set to 0.
 */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  const body = await readJson(req, schema);
  await connectDb();

  const src = await Product.findById(id).lean();
  if (!src) throw new ApiError(404, "NOT_FOUND", "Product not found.");

  const base = slugify(body.name.en);
  if (!base) throw new ApiError(422, "VALIDATION_ERROR", "Could not make a web address from that name.", { name: "Invalid" });
  for (let n = 1; n <= 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`.slice(0, 80);
    try {
      const doc = await Product.create({
        slug,
        code: body.code,
        name: { en: body.name.en, ...(body.name.es && { es: body.name.es }) },
        description: src.description,
        category: src.category,
        status: "draft",
        images: body.image ? [{ url: body.image }] : (src.images ?? []),
        soldBy: src.soldBy,
        unitLabel: src.unitLabel,
        priceCents: src.priceCents,
        compareAtPriceCents: src.compareAtPriceCents,
        discountPercent: src.discountPercent,
        minQuantity: src.minQuantity,
        quantityStep: src.quantityStep,
        options: src.options,
        variants: (src.variants ?? []).map((v) => ({ options: v.options, priceCents: v.priceCents, stock: 0, image: body.image ? undefined : v.image })),
        trackStock: src.trackStock,
        stock: body.stock,
        lowStockThreshold: src.lowStockThreshold,
        stockMode: src.stockMode,
        leadTimeDays: src.leadTimeDays,
        badges: [],
        weightOunces: src.weightOunces,
        dimensionsInches: src.dimensionsInches,
        seo: src.seo,
      });
      await checkStockLevels([doc._id], { notify: false });
      await audit(req, actor, "product.duplicate", { entity: "product", entityId: String(doc._id), after: { from: id, slug, name: body.name } });
      return json({ product: adminProduct((await Product.findById(doc._id).lean())!) }, { status: 201 });
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
    }
  }
  throw new ApiError(409, "SLUG_TAKEN", "Could not find a free web address. Try a different name.");
});

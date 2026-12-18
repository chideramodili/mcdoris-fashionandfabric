import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { productUpdate } from "@/lib/admin-schemas";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { adminProduct } from "@/lib/product-serializers";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { checkStockLevels } from "@/lib/stock-alerts";
import { syncIsOn } from "@/lib/clover-inventory";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

function checkId(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "NOT_FOUND", "Product not found.");
}

export const GET = route(async (req, ctx: Ctx) => {
  await requireStaff(req, { roles: rolesFor("catalogue.read") });
  const { id } = await ctx.params;
  checkId(id);
  await connectDb();
  const p = await Product.findById(id).lean();
  if (!p) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  return json({ product: adminProduct(p) });
});

export const PATCH = route(async (req, ctx: Ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const { id } = await ctx.params;
  checkId(id);
  const body = await readJson(req, productUpdate);
  await connectDb();

  const existing = await Product.findById(id).lean();
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  if (body.category && !(await Category.exists({ _id: body.category }))) {
    throw new ApiError(422, "VALIDATION_ERROR", "Category not found.", { category: "Not found" });
  }

  // Clover holds the master count for linked products, so a hand-typed number here would be overwritten at the next sync.
  if (existing.clover?.itemId && typeof body.stock === "number" && body.stock !== existing.stock && (await syncIsOn())) {
    throw new ApiError(409, "STOCK_MANAGED_BY_CLOVER", "This product's stock is managed in Clover. Change the count in Clover and it will update here within a few minutes.", { stock: "Managed in Clover" });
  }

  // null from the client means "clear this field".
  const set: Record<string, unknown> = {};
  const unset: Record<string, ""> = {};
  for (const [k, v] of Object.entries(body)) (v === null ? (unset[k] = "") : (set[k] = v));

  try {
    const updated = await Product.findByIdAndUpdate(
      id,
      { ...(Object.keys(set).length && { $set: set }), ...(Object.keys(unset).length && { $unset: unset }) },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) throw new ApiError(404, "NOT_FOUND", "Product not found.");
    await checkStockLevels([id], { notify: false });

    const changed = Object.keys(body);
    const old = existing as unknown as Record<string, unknown>;
    const now = updated as unknown as Record<string, unknown>;
    await audit(req, actor, "product.update", {
      entity: "product",
      entityId: id,
      before: Object.fromEntries(changed.map((k) => [k, old[k]])),
      after: Object.fromEntries(changed.map((k) => [k, now[k]])),
    });
    return json({ product: adminProduct(updated) });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError(409, "SLUG_TAKEN", "A product with that web address already exists.", { slug: "Already used" });
    throw err;
  }
});

/** Products are never hard-deleted (past orders refer to them); "delete" archives and hides them. */
export const DELETE = route(async (req, ctx: Ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const { id } = await ctx.params;
  checkId(id);
  await connectDb();
  const p = await Product.findByIdAndUpdate(id, { $set: { status: "archived" } }, { new: true }).lean();
  if (!p) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  await audit(req, actor, "product.archive", { entity: "product", entityId: id });
  return json({ product: adminProduct(p) });
});

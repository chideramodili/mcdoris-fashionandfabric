import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { categoryUpdate } from "@/lib/admin-schemas";
import { descendantIds } from "@/lib/catalogue";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { adminCategory } from "@/lib/category-serializers";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new ApiError(404, "NOT_FOUND", "Category not found.");
  const cat = await Category.findById(id);
  if (!cat) throw new ApiError(404, "NOT_FOUND", "Category not found.");
  return cat;
}

export const PATCH = route(async (req, ctx: Ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const { id } = await ctx.params;
  const body = await readJson(req, categoryUpdate);
  await connectDb();
  const cat = await load(id);

  if (body.parent) {
    const all = await Category.find().select("_id parent").lean();
    if (descendantIds(all, String(cat._id)).includes(body.parent)) {
      throw new ApiError(422, "VALIDATION_ERROR", "A category cannot be moved inside itself.", { parent: "Invalid" });
    }
    if (!all.some((c) => String(c._id) === body.parent)) throw new ApiError(422, "VALIDATION_ERROR", "Parent category not found.", { parent: "Not found" });
  }

  const before = adminCategory(cat);
  cat.set(body);
  try {
    await cat.save();
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError(409, "SLUG_TAKEN", "That web address is already used.", { slug: "Already used" });
    throw err;
  }
  await audit(req, actor, "category.update", { entity: "category", entityId: id, before, after: adminCategory(cat) });
  return json({ category: adminCategory(cat) });
});

export const DELETE = route(async (req, ctx: Ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const { id } = await ctx.params;
  await connectDb();
  const cat = await load(id);
  if (await Category.exists({ parent: cat._id })) {
    throw new ApiError(409, "CATEGORY_NOT_EMPTY", "Move or delete the sub-categories first.");
  }
  if (await Product.exists({ category: cat._id })) {
    throw new ApiError(409, "CATEGORY_NOT_EMPTY", "Move the products in this category first, or hide the category instead.");
  }
  await cat.deleteOne();
  await audit(req, actor, "category.delete", { entity: "category", entityId: id, before: adminCategory(cat) });
  return json({ ok: true });
});

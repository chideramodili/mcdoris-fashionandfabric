import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { categoryCreate } from "@/lib/admin-schemas";
import { slugify } from "@/lib/catalogue";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { dropNulls } from "@/lib/util";
import { adminCategory } from "@/lib/category-serializers";
import { Category } from "@/models/Category";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("catalogue.read") });
  await connectDb();
  const rows = await Category.find().sort({ sortOrder: 1, "name.en": 1 }).lean();
  return json({ items: rows.map(adminCategory) });
});

export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("catalogue.write") });
  const body = await readJson(req, categoryCreate);
  await connectDb();

  if (body.parent && !(await Category.exists({ _id: body.parent }))) {
    throw new ApiError(422, "VALIDATION_ERROR", "Parent category not found.", { parent: "Not found" });
  }
  const baseSlug = body.slug ?? slugify(body.name.en);
  let slug = baseSlug;
  if (baseSlug && !body.slug) {
    for (let n = 2; n < 50 && (await Category.exists({ slug })); n++) slug = `${baseSlug.slice(0, 76)}-${n}`;
  }
  if (!slug) throw new ApiError(422, "VALIDATION_ERROR", "Could not make a web address from that name.", { slug: "Required" });
  try {
    const created = await Category.create({ ...dropNulls(body), slug });
    await audit(req, actor, "category.create", { entity: "category", entityId: String(created._id), after: { slug, name: body.name } });
    return json({ category: adminCategory(created) }, { status: 201 });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError(409, "SLUG_TAKEN", "That web address is already used.", { slug: "Already used" });
    throw err;
  }
});

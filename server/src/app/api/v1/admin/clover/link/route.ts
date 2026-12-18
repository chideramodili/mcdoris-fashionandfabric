import { z } from "zod";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { objectId } from "@/lib/admin-schemas";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { CloverNotConnectedError, getInventoryClient } from "@/lib/clover-inventory";
import { syncProblem } from "@/lib/clover-inventory/match";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

const schema = z.object({ productId: objectId, itemId: z.string().trim().min(1).max(60).nullable() }).strict();

/** Links a website product to a Clover item by hand ({ itemId: "…" }), or removes the link ({ itemId: null }). The next sync copies Clover's count. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("clover.write") });
  const { productId, itemId } = await readJson(req, schema);
  const client = getInventoryClient();
  if (!client) throw new ApiError(404, "NOT_AVAILABLE", "Clover stock sync is not switched on for this site.");
  await connectDb();
  const p = await Product.findById(productId).select("name trackStock stockMode variants clover").lean();
  if (!p) throw new ApiError(404, "NOT_FOUND", "Product not found.");

  if (itemId === null) {
    await Product.updateOne({ _id: productId }, { $unset: { clover: "" } });
    await audit(req, actor, "clover.unlink", { entity: "product", entityId: productId, before: p.clover });
    return json({ ok: true });
  }

  const problem = syncProblem({ trackStock: p.trackStock, stockMode: p.stockMode, variantCount: p.variants?.length ?? 0 });
  if (problem) throw new ApiError(422, "VALIDATION_ERROR", `This product cannot be kept in step with Clover because it ${problem}.`, { productId: "Not supported" });
  let items;
  try {
    items = await client.listItems();
  } catch (err) {
    if (err instanceof CloverNotConnectedError) throw new ApiError(409, "NOT_CONNECTED", err.message);
    throw new ApiError(502, "CLOVER_UNAVAILABLE", "Could not reach Clover. Please try again in a few minutes.");
  }
  if (!items.some((i) => i.id === itemId)) throw new ApiError(422, "VALIDATION_ERROR", "That item was not found in Clover.", { itemId: "Not found in Clover" });
  try {
    await Product.updateOne({ _id: productId }, { $set: { clover: { itemId, linkedAt: new Date(), linkedBy: "manual" } } });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError(409, "ALREADY_LINKED", "That Clover item is already linked to another product.", { itemId: "Already linked" });
    throw err;
  }
  await audit(req, actor, "clover.link", { entity: "product", entityId: productId, after: { itemId } });
  return json({ ok: true });
});

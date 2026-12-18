import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { CloverNotConnectedError, getInventoryClient } from "@/lib/clover-inventory";
import { matchItems, type MatchProduct } from "@/lib/clover-inventory/match";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

/**
 * What still needs a person: website products with no Clover item, Clover items with no product, and clear matches the next sync will link.
 * Link by hand with POST /admin/clover/link.
 */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("clover.read") });
  const client = getInventoryClient();
  if (!client) throw new ApiError(404, "NOT_AVAILABLE", "Clover stock sync is not switched on for this site.");
  await connectDb();
  let items;
  try {
    items = await client.listItems();
  } catch (err) {
    if (err instanceof CloverNotConnectedError) throw new ApiError(409, "NOT_CONNECTED", err.message);
    console.error("Clover item list failed:", err);
    throw new ApiError(502, "CLOVER_UNAVAILABLE", "Could not reach Clover. Please try again in a few minutes.");
  }
  const products = await Product.find({ status: { $ne: "archived" } }).select("name code clover status trackStock stockMode variants stock").lean();
  const mp: MatchProduct[] = products.map((p) => ({ id: String(p._id), name: p.name.en, code: p.code, cloverItemId: p.clover?.itemId ?? null, status: p.status, trackStock: p.trackStock, stockMode: p.stockMode, variantCount: p.variants?.length ?? 0 }));
  const m = matchItems(mp, items);
  const pById = new Map(products.map((p) => [String(p._id), p]));
  const iById = new Map(items.map((i) => [i.id, i]));
  const prod = (id: string) => ({ id, name: pById.get(id)?.name.en ?? "", code: pById.get(id)?.code ?? null, stock: pById.get(id)?.stock ?? 0 });
  const item = (id: string) => iById.get(id)!;
  return json({
    willLinkNextSync: m.links.map((l) => ({ product: prod(l.productId), item: item(l.itemId), matchedBy: l.by })),
    products: m.unmatchedProducts.map(prod), // website products with no Clover item
    items: m.unmatchedItems.map(item), // Clover items with no website product
    ambiguous: m.ambiguous.map((a) => ({ product: prod(a.productId), items: a.itemIds.map(item) })), // more than one possible match: pick by hand
    notSynced: m.notSynced.map((n) => ({ product: prod(n.productId), reason: n.reason })), // e.g. products with sizes/colours
    linked: products.filter((p) => p.clover?.itemId).length,
  });
});

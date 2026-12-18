import type { CloverItem } from "./types";

export type MatchProduct = {
  id: string;
  name: string;
  code?: string | null;
  cloverItemId?: string | null;
  status: string;
  trackStock: boolean;
  stockMode: string;
  variantCount: number;
};

/** Only plain "ready stock" products with one stock number can be kept in step with one Clover item. */
export function syncProblem(p: Pick<MatchProduct, "trackStock" | "stockMode" | "variantCount">): string | null {
  if (p.variantCount > 0) return "has sizes or colours (variants)";
  if (!p.trackStock) return "stock counting is off";
  if (p.stockMode !== "ready_stock") return "is pre-order or made to order";
  return null;
}

/** Capitals, extra spaces and the usual dash/quote variants do not make two names different. */
export function normName(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‐-―]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
const normCode = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export type PlannedLink = { productId: string; itemId: string; by: "code" | "name" };
export interface MatchResult {
  links: PlannedLink[]; // safe to apply
  unmatchedProducts: string[]; // product ids with no single clear Clover item
  unmatchedItems: string[]; // Clover item ids with no single clear product
  ambiguous: { productId: string; itemIds: string[] }[];
  notSynced: { productId: string; reason: string }[];
}

/**
 * Pairs website products with Clover items. Rules, in order:
 *  1. same number (the product's code against the item's code or SKU), when exactly one on each side has it;
 *  2. same name (ignoring capitals and spacing), when exactly one on each side has it.
 * Anything unclear is left for a person to link by hand; nothing is ever guessed.
 */
export function matchItems(products: MatchProduct[], items: CloverItem[]): MatchResult {
  const res: MatchResult = { links: [], unmatchedProducts: [], unmatchedItems: [], ambiguous: [], notSynced: [] };
  const linkedItemIds = new Set(products.filter((p) => p.cloverItemId).map((p) => p.cloverItemId!));
  const freeItems = items.filter((i) => !linkedItemIds.has(i.id));
  const takenItems = new Set<string>();

  const candidates: MatchProduct[] = [];
  for (const p of products) {
    if (p.status === "archived" || p.cloverItemId) continue;
    const problem = syncProblem(p);
    if (problem) res.notSynced.push({ productId: p.id, reason: problem });
    else candidates.push(p);
  }

  const claim = (p: MatchProduct, hits: CloverItem[], by: "code" | "name", sameKeyProducts: number): boolean => {
    if (!hits.length) return false;
    if (hits.length > 1 || sameKeyProducts > 1) {
      res.ambiguous.push({ productId: p.id, itemIds: hits.map((h) => h.id) });
      return true; // handled (as ambiguous): do not fall through to a weaker rule
    }
    const item = hits[0]!;
    if (takenItems.has(item.id)) return false;
    takenItems.add(item.id);
    res.links.push({ productId: p.id, itemId: item.id, by });
    return true;
  };

  const done = new Set<string>();
  for (const p of candidates) {
    const code = normCode(p.code);
    if (!code) continue;
    const hits = freeItems.filter((i) => normCode(i.code) === code || normCode(i.sku) === code);
    const sameKey = candidates.filter((o) => normCode(o.code) === code).length;
    if (claim(p, hits, "code", sameKey)) done.add(p.id);
  }
  for (const p of candidates) {
    if (done.has(p.id)) continue;
    const name = normName(p.name);
    const hits = freeItems.filter((i) => !takenItems.has(i.id) && normName(i.name) === name);
    // Count every product still unlinked with this name (including ones just marked ambiguous), so a twin is never matched on its own.
    const sameKey = candidates.filter((o) => !res.links.some((l) => l.productId === o.id) && normName(o.name) === name).length;
    if (claim(p, hits, "name", sameKey)) done.add(p.id);
  }

  const ambiguousProducts = new Set(res.ambiguous.map((a) => a.productId));
  const linkedProducts = new Set(res.links.map((l) => l.productId));
  res.unmatchedProducts = candidates.filter((p) => !linkedProducts.has(p.id) && !ambiguousProducts.has(p.id)).map((p) => p.id);
  const ambiguousItems = new Set(res.ambiguous.flatMap((a) => a.itemIds));
  res.unmatchedItems = freeItems.filter((i) => !takenItems.has(i.id) && !ambiguousItems.has(i.id)).map((i) => i.id);
  return res;
}

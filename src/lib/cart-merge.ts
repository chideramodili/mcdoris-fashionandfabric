import { roundQty } from "./pricing";

export type MergeItem = { product: unknown; variantId?: unknown; quantity: number; unitPriceCentsAtAdd: number };

const key = (i: MergeItem) => `${String(i.product)}|${String(i.variantId ?? "")}`;

/**
 * Combines the signed-in customer's cart with the guest cart they built before signing in.
 * The same product and option adds up; the customer's own items stay first; the cart size limit is respected.
 * Stock and minimum-quantity problems are not decided here: the cart view shows warnings, checkout enforces them.
 */
export function mergeCartItems<T extends MergeItem>(mine: T[], guest: T[], maxLines: number, maxQty = 10000): { items: T[]; dropped: number } {
  const out = mine.map((i) => ({ ...i }));
  let dropped = 0;
  for (const g of guest) {
    const existing = out.find((i) => key(i) === key(g));
    if (existing) {
      existing.quantity = Math.min(maxQty, roundQty(existing.quantity + g.quantity));
      existing.unitPriceCentsAtAdd = g.unitPriceCentsAtAdd;
    } else if (out.length < maxLines) {
      out.push({ ...g });
    } else {
      dropped++;
    }
  }
  return { items: out, dropped };
}

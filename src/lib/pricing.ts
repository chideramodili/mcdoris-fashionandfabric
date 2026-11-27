import { applyDiscount } from "./money";

/** Unit price a customer pays: the variant's own price if it has one, then any percentage discount. */
export function unitPriceCents(
  p: { priceCents: number; discountPercent?: number | null },
  variant?: { priceCents?: number | null } | null,
): number {
  const base = variant?.priceCents ?? p.priceCents;
  return p.discountPercent && p.discountPercent > 0 ? applyDiscount(base, p.discountPercent) : base;
}

export const roundQty = (q: number): number => Math.round(q * 100) / 100;

/** Returns an error message, or null when the quantity is allowed (minimum and step, e.g. 6-yard sets or half-yards). */
export function checkQuantity(q: number, min: number, step: number): string | null {
  if (!Number.isFinite(q) || q <= 0) return "Quantity must be greater than zero.";
  if (q < min - 1e-9) return `The minimum quantity is ${min}.`;
  const steps = (q - min) / step;
  if (Math.abs(steps - Math.round(steps)) > 1e-6) return `Quantity must go up in steps of ${step}.`;
  return null;
}

type StockInfo = {
  stockMode: "ready_stock" | "preorder" | "made_to_order";
  trackStock: boolean;
  stock: number;
  reservedStock: number;
  variants?: { _id?: unknown; stock: number }[];
};

/** How many can be bought right now, or null when there is no limit (preorder, made to order, untracked). */
export function availableFor(p: StockInfo, variantId?: string | null): number | null {
  if (p.stockMode !== "ready_stock" || !p.trackStock) return null;
  if (p.variants && p.variants.length > 0) {
    const v = p.variants.find((x) => String(x._id) === variantId);
    return v ? Math.max(0, v.stock) : 0;
  }
  return Math.max(0, p.stock - p.reservedStock);
}

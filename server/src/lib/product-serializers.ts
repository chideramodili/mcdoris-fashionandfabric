import type { IProduct } from "../models/Product";
import { availabilityOf, availableQuantity, effectivePrice, pick, type Lang } from "./catalogue";

type Lean = Omit<IProduct, "variants"> & {
  variants?: { _id?: unknown; options: Record<string, string>; priceCents?: number; stock: number; image?: string }[];
};

const usd = (amount: number) => ({ amount, currency: "USD" as const });

/** "Only N left" is shown only when stock is genuinely low; otherwise the exact number stays private. */
function stockLeft(p: Lean): number | null {
  if (!p.trackStock || p.stockMode !== "ready_stock" || (p.variants?.length ?? 0) > 0) return null;
  return availabilityOf(p) === "low_stock" ? Math.max(0, Math.floor(availableQuantity(p))) : null;
}

/** Public shape from API_CONTRACT.md. Never exposes exact stock, weights or internal fields. */
export function publicProduct(p: Lean, lang: Lang, category?: { id: string; slug: string; path: string[] } | null) {
  const price = effectivePrice(p);
  return {
    id: String(p._id),
    slug: p.slug,
    code: p.code ?? null,
    name: pick(p.name, lang),
    description: pick(p.description, lang),
    category: category ?? null,
    images: (p.images ?? []).map((i) => ({ url: i.url, alt: pick(i.alt, lang) || pick(p.name, lang), width: i.width ?? null, height: i.height ?? null })),
    soldBy: p.soldBy,
    unitLabel: pick(p.unitLabel, lang) || null,
    price: usd(price.priceCents),
    compareAtPrice: price.compareAtPriceCents ? usd(price.compareAtPriceCents) : null,
    discountPercent: price.discountPercent,
    minQuantity: p.minQuantity,
    quantityStep: p.quantityStep,
    options: p.options ?? [],
    variants: (p.variants ?? []).map((v) => ({
      id: String(v._id),
      options: v.options,
      price: usd(v.priceCents ?? price.priceCents),
      availability: availabilityOf({ ...p, variants: undefined, stock: v.stock, reservedStock: 0 }),
      image: v.image ?? null,
    })),
    availability: availabilityOf(p),
    stockLeft: stockLeft(p),
    brand: p.brand ?? null,
    saleEndsAt: p.saleEndsAt ? p.saleEndsAt.toISOString() : null,
    leadTimeDays: p.stockMode === "ready_stock" ? null : (p.leadTimeDays ?? null),
    badges: p.badges ?? [],
    rating: { average: p.ratingAverage, count: p.ratingCount },
    seo: { title: pick(p.seo?.title, lang) || pick(p.name, lang), description: pick(p.seo?.description, lang) || pick(p.description, lang).slice(0, 160) },
  };
}

/** Lighter shape for product grids. */
/** `topCategory` is the main (top-level) category the product sits under; the products list fills it in. */
export function productCard(p: Lean, lang: Lang, topCategory?: { slug: string; name: string } | null) {
  const price = effectivePrice(p);
  return {
    id: String(p._id),
    slug: p.slug,
    name: pick(p.name, lang),
    category: topCategory ?? null,
    image: p.images?.[0]?.url ?? null,
    soldBy: p.soldBy,
    unitLabel: pick(p.unitLabel, lang) || null,
    price: usd(price.priceCents),
    compareAtPrice: price.compareAtPriceCents ? usd(price.compareAtPriceCents) : null,
    discountPercent: price.discountPercent,
    availability: availabilityOf(p),
    stockLeft: stockLeft(p),
    brand: p.brand ?? null,
    saleEndsAt: p.saleEndsAt ? p.saleEndsAt.toISOString() : null,
    badges: p.badges ?? [],
    rating: { average: p.ratingAverage, count: p.ratingCount },
  };
}

/** Staff view: everything, both languages, exact stock. */
export function adminProduct(p: Lean) {
  return {
    id: String(p._id),
    slug: p.slug,
    code: p.code ?? null,
    stockAlertLevel: p.stockAlertLevel ?? "ok",
    clover: p.clover?.itemId ? { itemId: p.clover.itemId, linkedAt: p.clover.linkedAt ? p.clover.linkedAt.toISOString() : null, linkedBy: p.clover.linkedBy ?? null } : null,
    name: p.name,
    description: p.description ?? {},
    category: String(p.category),
    status: p.status,
    images: p.images ?? [],
    soldBy: p.soldBy,
    unitLabel: p.unitLabel ?? {},
    priceCents: p.priceCents,
    compareAtPriceCents: p.compareAtPriceCents ?? null,
    discountPercent: p.discountPercent ?? null,
    minQuantity: p.minQuantity,
    quantityStep: p.quantityStep,
    options: p.options ?? [],
    variants: (p.variants ?? []).map((v) => ({ id: String(v._id), options: v.options, priceCents: v.priceCents ?? null, stock: v.stock, image: v.image ?? null })),
    trackStock: p.trackStock,
    stock: p.stock,
    reservedStock: p.reservedStock,
    availableStock: availableQuantity(p),
    lowStockThreshold: p.lowStockThreshold,
    stockMode: p.stockMode,
    leadTimeDays: p.leadTimeDays ?? null,
    badges: p.badges ?? [],
    brand: p.brand ?? null,
    saleEndsAt: p.saleEndsAt ? p.saleEndsAt.toISOString() : null,
    weightOunces: p.weightOunces ?? null,
    dimensionsInches: p.dimensionsInches ?? null,
    seo: p.seo ?? {},
    availability: availabilityOf(p),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

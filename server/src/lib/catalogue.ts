import { applyDiscount } from "./money";

export type Lang = "en" | "es";
type Loc = { en?: string; es?: string } | undefined | null;

export function parseLang(value: string | null | undefined): Lang {
  return value === "es" ? "es" : "en";
}

/** Spanish when available, otherwise English (so a missing translation never shows a blank). */
export function pick(loc: Loc, lang: Lang): string {
  if (!loc) return "";
  return (lang === "es" ? loc.es || loc.en : loc.en) ?? "";
}

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export type Availability = "in_stock" | "low_stock" | "out_of_stock" | "preorder" | "made_to_order";

type StockFields = {
  stockMode: "ready_stock" | "preorder" | "made_to_order";
  trackStock: boolean;
  stock: number;
  reservedStock: number;
  lowStockThreshold: number;
  variants?: { stock: number }[];
};

export function availableQuantity(p: Pick<StockFields, "stock" | "reservedStock" | "variants">): number {
  if (p.variants && p.variants.length > 0) return p.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
  return Math.max(0, p.stock - p.reservedStock);
}

export function availabilityOf(p: StockFields): Availability {
  if (p.stockMode === "preorder") return "preorder";
  if (p.stockMode === "made_to_order") return "made_to_order";
  if (!p.trackStock) return "in_stock";
  const qty = availableQuantity(p);
  if (qty <= 0) return "out_of_stock";
  if (qty <= p.lowStockThreshold) return "low_stock";
  return "in_stock";
}

/** Customer-facing price. A percentage discount wins over a manual "compare at" price. */
export function effectivePrice(p: { priceCents: number; compareAtPriceCents?: number | null; discountPercent?: number | null }) {
  if (p.discountPercent && p.discountPercent > 0) {
    return { priceCents: applyDiscount(p.priceCents, p.discountPercent), compareAtPriceCents: p.priceCents, discountPercent: p.discountPercent };
  }
  if (p.compareAtPriceCents && p.compareAtPriceCents > p.priceCents) {
    const pct = Math.round(((p.compareAtPriceCents - p.priceCents) / p.compareAtPriceCents) * 100);
    return { priceCents: p.priceCents, compareAtPriceCents: p.compareAtPriceCents, discountPercent: pct };
  }
  return { priceCents: p.priceCents, compareAtPriceCents: null, discountPercent: null };
}

export type CatNode = { id: string; slug: string; name: string; image: string | null; showOnHome: boolean; children: CatNode[] };

type CatRow = { _id: unknown; slug: string; name: Loc; image?: string | null; parent?: unknown; sortOrder?: number; showOnHome?: boolean };

export function buildTree(rows: CatRow[], lang: Lang): CatNode[] {
  const sorted = [...rows].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || pick(a.name, "en").localeCompare(pick(b.name, "en")));
  const nodes = new Map<string, CatNode>();
  for (const r of sorted) nodes.set(String(r._id), { id: String(r._id), slug: r.slug, name: pick(r.name, lang), image: r.image ?? null, showOnHome: r.showOnHome ?? true, children: [] });
  const roots: CatNode[] = [];
  for (const r of sorted) {
    const node = nodes.get(String(r._id))!;
    const parent = r.parent ? nodes.get(String(r.parent)) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}

/** The category id plus every descendant id (used so "Lace" also shows George Lace products). */
export function descendantIds(rows: { _id: unknown; parent?: unknown }[], rootId: string): string[] {
  const byParent = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.parent) continue;
    const key = String(r.parent);
    byParent.set(key, [...(byParent.get(key) ?? []), String(r._id)]);
  }
  const out: string[] = [];
  const stack = [rootId];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue; // guards against a cycle in bad data
    seen.add(id);
    out.push(id);
    stack.push(...(byParent.get(id) ?? []));
  }
  return out;
}

/** Names from the top level down to this category, e.g. ["Lace", "George Lace"]. */
export function categoryPath(rows: CatRow[], id: string, lang: Lang): { slug: string; name: string }[] {
  const byId = new Map(rows.map((r) => [String(r._id), r]));
  const path: { slug: string; name: string }[] = [];
  const seen = new Set<string>();
  let cur = byId.get(id);
  while (cur && !seen.has(String(cur._id))) {
    seen.add(String(cur._id));
    path.unshift({ slug: cur.slug, name: pick(cur.name, lang) });
    cur = cur.parent ? byId.get(String(cur.parent)) : undefined;
  }
  return path;
}

export function parsePaging(params: URLSearchParams, defaultLimit = 24) {
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(params.get("limit")) || defaultLimit)));
  return { page, limit, skip: (page - 1) * limit };
}

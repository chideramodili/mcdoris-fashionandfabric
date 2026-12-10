import { z } from "zod";
import { productCreate, productUpdate } from "./admin-schemas";
import { slugify } from "./catalogue";
import { parseCsv } from "./csv-parse";
import { csvLine } from "./csv";
import { Category } from "../models/Category";
import { Product } from "../models/Product";

export const IMPORT_MAX_ROWS = 500;
export const COLUMNS = [
  "slug", "code", "name_en", "name_es", "description_en", "description_es", "category", "status", "price", "compare_at_price", "sold_by", "unit_label_en", "unit_label_es",
  "min_quantity", "quantity_step", "track_stock", "stock", "low_stock_threshold", "stock_mode", "lead_time_days", "badges", "weight_ounces", "images",
  "variant_options", "variant_price", "variant_stock",
] as const;
type Col = (typeof COLUMNS)[number];
const PRODUCT_COLS = COLUMNS.filter((c) => !c.startsWith("variant_"));

export const importSchema = z
  .object({ csv: z.string().min(1).max(1_500_000), dryRun: z.boolean().default(true), onExisting: z.enum(["skip", "update"]).default("skip") })
  .strict();

export type ImportIssue = { row: number; column: string | null; message: string };
export type ImportPlan = { row: number; slug: string; action: "create" | "update" | "skip"; name: string; variants: number };

export const templateCsv = () =>
  [
    csvLine([...COLUMNS]),
    csvLine(["ankara-royal-blue", "7385", "Ankara Royal Blue", "Ankara azul real", "Bold wax print, 6 yards.", "", "ankara-fabrics", "draft", "45.00", "55.00", "yard", "yard", "yarda", "1", "0.5", "yes", "40", "5", "ready_stock", "", "new;hot", "16", "https://example.com/images/ankara-blue-1.jpg;https://example.com/images/ankara-blue-2.jpg", "", "", ""]),
    csvLine(["lace-shirt", "", "Lace shirt", "Camisa de encaje", "", "", "ready-to-wear", "draft", "80.00", "", "piece", "", "", "1", "1", "yes", "", "", "ready_stock", "", "", "12", "https://example.com/images/shirt.jpg", "Size=M;Color=White", "80.00", "6"]),
    csvLine(["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "Size=L;Color=White", "85.00", "4"]),
  ].join("\r\n") + "\r\n";

const YES = new Set(["yes", "y", "true", "1"]);
const NO = new Set(["no", "n", "false", "0"]);

/** "45", "45.5", "45.50" -> cents, without floating-point maths. null when it is not a money amount. */
export function toCents(s: string): number | null {
  const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(s.trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || "0");
}

type VariantIn = { row: number; options: Record<string, string>; priceCents?: number; stock: number };
type Group = { row: number; slug: string; cells: Partial<Record<Col, string>>; variants: VariantIn[] };

const FIELD_COL: Record<string, Col> = {
  slug: "slug", code: "code", name: "name_en", description: "description_en", category: "category", status: "status", priceCents: "price", compareAtPriceCents: "compare_at_price",
  soldBy: "sold_by", unitLabel: "unit_label_en", minQuantity: "min_quantity", quantityStep: "quantity_step", trackStock: "track_stock", stock: "stock",
  lowStockThreshold: "low_stock_threshold", stockMode: "stock_mode", leadTimeDays: "lead_time_days", badges: "badges", weightOunces: "weight_ounces", images: "images",
};

/** Reads and checks the whole file. Writes nothing unless `apply` is true and there are no problems at all. */
export async function runProductImport(input: z.infer<typeof importSchema>) {
  const issues: ImportIssue[] = [];
  const add = (row: number, column: string | null, message: string) => issues.push({ row, column, message });

  let table: string[][];
  try {
    table = parseCsv(input.csv, { maxRows: IMPORT_MAX_ROWS, maxCols: COLUMNS.length });
  } catch (e) {
    return { ok: false as const, issues: [{ row: 0, column: null, message: (e as Error).message }], plan: [] as ImportPlan[], groups: [] as Group[] };
  }
  const header = (table.shift() ?? []).map((h) => h.trim().toLowerCase());
  const unknown = header.filter((h) => !(COLUMNS as readonly string[]).includes(h));
  if (unknown.length) add(1, unknown.join(", "), `Unknown column(s). Use the template's column names: ${COLUMNS.join(", ")}.`);
  if (new Set(header).size !== header.length) add(1, null, "A column name appears twice.");
  if (!header.includes("name_en") && !header.includes("slug")) add(1, null, "The file needs at least a slug or name_en column.");
  if (issues.length) return { ok: false as const, issues, plan: [] as ImportPlan[], groups: [] as Group[] };
  if (table.length === 0) return { ok: false as const, issues: [{ row: 0, column: null, message: "The file has no product rows." }], plan: [], groups: [] as Group[] };

  // 1. Group rows into products. A row with no slug and no name continues the product above (an extra variant).
  const groups: Group[] = [];
  const seen = new Map<string, number>();
  table.forEach((cells, idx) => {
    const row = idx + 2; // spreadsheet row number (row 1 is the header)
    if (cells.length > header.length) return add(row, null, "This row has more cells than the header has columns.");
    const r: Partial<Record<Col, string>> = {};
    header.forEach((h, i) => { const v = (cells[i] ?? "").trim(); if (v !== "") r[h as Col] = v; });
    const hasProduct = PRODUCT_COLS.some((c) => r[c] !== undefined);
    if (!hasProduct && groups.length && (r.variant_options || r.variant_price || r.variant_stock)) {
      return addVariant(groups[groups.length - 1]!, row, r);
    }
    if (!hasProduct) return add(row, null, "Empty row.");
    const slug = (r.slug ?? (r.name_en ? slugify(r.name_en) : "")).toLowerCase();
    if (!slug) return add(row, "slug", "Give a slug or a name_en to make one from.");
    if (seen.has(slug)) return add(row, "slug", `The product "${slug}" already appears on row ${seen.get(slug)}. Put extra variants on rows below it with the product columns left empty.`);
    seen.set(slug, row);
    const g: Group = { row, slug, cells: r, variants: [] };
    groups.push(g);
    if (r.variant_options || r.variant_price || r.variant_stock) addVariant(g, row, r);
  });

  function addVariant(g: Group, row: number, r: Partial<Record<Col, string>>) {
    if (!r.variant_options) return add(row, "variant_options", "A variant row needs variant_options like Size=M;Color=White.");
    const options: Record<string, string> = {};
    for (const part of r.variant_options.split(";")) {
      const [k, ...rest] = part.split("=");
      const key = (k ?? "").trim(), val = rest.join("=").trim();
      if (!key || !val) return add(row, "variant_options", `"${part}" is not Name=Value.`);
      if (key in options) return add(row, "variant_options", `The option "${key}" is listed twice.`);
      options[key] = val;
    }
    let priceCents: number | undefined;
    if (r.variant_price !== undefined) {
      const c = toCents(r.variant_price);
      if (c === null) return add(row, "variant_price", "Use a plain amount like 45 or 45.50.");
      priceCents = c;
    }
    let stock = 0;
    if (r.variant_stock !== undefined) {
      if (!/^\d{1,7}$/.test(r.variant_stock)) return add(row, "variant_stock", "Use a whole number.");
      stock = Number(r.variant_stock);
    }
    g.variants.push({ row, options, priceCents, stock });
  }

  // 2. Look up categories and existing products.
  const cats = await Category.find().select("slug name").lean<{ _id: unknown; slug: string; name: { en: string } }[]>();
  const catBy = new Map<string, string>();
  for (const c of cats) { catBy.set(c.slug.toLowerCase(), String(c._id)); catBy.set(c.name.en.trim().toLowerCase(), String(c._id)); }
  const existing = new Map((await Product.find({ slug: { $in: groups.map((g) => g.slug) } }).select("slug").lean<{ slug: string; _id: unknown }[]>()).map((p) => [p.slug, String(p._id)]));

  // 3. Convert each product's cells and validate them with the same rules the admin forms use.
  const plan: ImportPlan[] = [];
  const built: { group: Group; action: "create" | "update" | "skip"; data: Record<string, unknown>; id?: string }[] = [];
  for (const g of groups) {
    const c = g.cells;
    const isUpdate = existing.has(g.slug);
    const action: "create" | "update" | "skip" = isUpdate ? (input.onExisting === "update" ? "update" : "skip") : "create";
    const name = c.name_en ?? g.slug;
    plan.push({ row: g.row, slug: g.slug, action, name, variants: g.variants.length });
    if (action === "skip") continue;
    const bad = (col: Col, msg: string) => add(g.row, col, msg);
    const d: Record<string, unknown> = {};
    if (!isUpdate) d.slug = g.slug;
    if (c.code !== undefined) { if (c.code.length > 40) bad("code", "Keep the item number to 40 characters or fewer."); else d.code = c.code; }
    if (c.name_en !== undefined || c.name_es !== undefined) d.name = { ...(c.name_en !== undefined && { en: c.name_en }), ...(c.name_es !== undefined && { es: c.name_es }) };
    if (c.description_en !== undefined || c.description_es !== undefined) d.description = { ...(c.description_en !== undefined && { en: c.description_en }), ...(c.description_es !== undefined && { es: c.description_es }) };
    if (c.category !== undefined) {
      const id = catBy.get(c.category.toLowerCase());
      if (!id) bad("category", `No category "${c.category}". Use an existing category's slug or English name.`); else d.category = id;
    }
    if (c.status !== undefined) d.status = c.status.toLowerCase();
    if (c.price !== undefined) { const v = toCents(c.price); if (v === null) bad("price", "Use a plain amount like 45 or 45.50 (no $ sign)."); else d.priceCents = v; }
    if (c.compare_at_price !== undefined) { const v = toCents(c.compare_at_price); if (v === null) bad("compare_at_price", "Use a plain amount like 55 or 55.00."); else d.compareAtPriceCents = v; }
    if (c.sold_by !== undefined) d.soldBy = c.sold_by.toLowerCase();
    if (c.unit_label_en !== undefined || c.unit_label_es !== undefined) d.unitLabel = { ...(c.unit_label_en !== undefined && { en: c.unit_label_en }), ...(c.unit_label_es !== undefined && { es: c.unit_label_es }) };
    for (const [col, key, whole] of [["min_quantity", "minQuantity", false], ["quantity_step", "quantityStep", false], ["stock", "stock", false], ["low_stock_threshold", "lowStockThreshold", true], ["lead_time_days", "leadTimeDays", true], ["weight_ounces", "weightOunces", false]] as const) {
      const v = c[col];
      if (v === undefined) continue;
      if (!(whole ? /^\d{1,7}$/ : /^\d{1,7}(\.\d{1,3})?$/).test(v)) bad(col, whole ? "Use a whole number." : "Use a number like 2 or 0.5."); else d[key] = Number(v);
    }
    if (c.track_stock !== undefined) {
      const v = c.track_stock.toLowerCase();
      if (YES.has(v)) d.trackStock = true; else if (NO.has(v)) d.trackStock = false; else bad("track_stock", "Use yes or no.");
    }
    if (c.stock_mode !== undefined) d.stockMode = c.stock_mode.toLowerCase();
    if (c.badges !== undefined) d.badges = c.badges.split(";").map((b) => b.trim().toLowerCase()).filter(Boolean);
    if (c.images !== undefined) d.images = c.images.split(";").map((u) => ({ url: u.trim() })).filter((i) => i.url);
    if (g.variants.length) {
      const keys = Object.keys(g.variants[0]!.options).sort().join("|");
      const combos = new Set<string>();
      for (const v of g.variants) {
        if (Object.keys(v.options).sort().join("|") !== keys) add(v.row, "variant_options", `Every variant of "${g.slug}" must use the same option names (${keys.split("|").join(", ")}).`);
        const combo = JSON.stringify(Object.entries(v.options).sort());
        if (combos.has(combo)) add(v.row, "variant_options", "This combination appears twice.");
        combos.add(combo);
      }
      d.options = Object.keys(g.variants[0]!.options).map((n) => ({ name: n, values: [...new Set(g.variants.map((v) => v.options[n]).filter((x): x is string => !!x))] }));
      d.variants = g.variants.map((v) => ({ options: v.options, ...(v.priceCents !== undefined && { priceCents: v.priceCents }), stock: v.stock }));
    }
    const parsed = (isUpdate ? productUpdate : productCreate).safeParse(d);
    if (!parsed.success) {
      for (const iss of parsed.error.issues) {
        const head = String(iss.path[0] ?? "");
        if (head === "variants" || head === "options") { const vi = Number(iss.path[1]); add(g.variants[vi]?.row ?? g.row, "variant_options", iss.message); continue; }
        add(g.row, FIELD_COL[head] ?? null, iss.path.length > 1 && head === "name" ? "name_en is required." : iss.message);
      }
      continue;
    }
    built.push({ group: g, action, data: parsed.data as Record<string, unknown>, id: existing.get(g.slug) });
  }
  const ok = issues.length === 0;
  return { ok, issues: issues.sort((a, b) => a.row - b.row), plan, groups, built };
}

type Built = NonNullable<Awaited<ReturnType<typeof runProductImport>>["built"]>;

/** Writes the checked products. Existing variants are matched by their options so their ids (used by carts and past orders) never change. */
export async function applyProductImport(built: Built) {
  const done = { created: 0, updated: 0 };
  for (const b of built) {
    if (b.action === "create") {
      await Product.create(b.data);
      done.created++;
      continue;
    }
    const doc = await Product.findById(b.id);
    if (!doc) continue;
    const { variants, options, ...scalars } = b.data as { variants?: { options: Record<string, string>; priceCents?: number; stock: number }[]; options?: unknown } & Record<string, unknown>;
    for (const [k, v] of Object.entries(scalars)) {
      if (k === "name" || k === "description" || k === "unitLabel") doc.set(k, { ...((doc.get(k) as object | undefined) ?? {}), ...(v as object) });
      else doc.set(k, v);
    }
    if (variants) {
      const keyOf = (o: Record<string, string> | Map<string, string>) => JSON.stringify([...(o instanceof Map ? o.entries() : Object.entries(o))].sort());
      for (const v of variants) {
        const hit = doc.variants.find((x) => keyOf(x.options as unknown as Map<string, string>) === keyOf(v.options));
        if (hit) { if (v.priceCents !== undefined) hit.priceCents = v.priceCents; hit.stock = v.stock; }
        else doc.variants.push({ options: v.options, priceCents: v.priceCents, stock: v.stock } as never);
      }
      const names = [...new Set(doc.variants.flatMap((x) => [...(x.options as unknown as Map<string, string>).keys()]))];
      doc.set("options", names.map((n) => ({ name: n, values: [...new Set(doc.variants.map((x) => (x.options as unknown as Map<string, string>).get(n)).filter((s): s is string => !!s))] })));
    }
    await doc.save();
    done.updated++;
  }
  return done;
}

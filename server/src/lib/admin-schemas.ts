import { Types } from "mongoose";
import { z } from "zod";
import { BADGES, SOLD_BY, STOCK_MODES } from "../models/Product";

export const objectId = z.string().refine((v) => Types.ObjectId.isValid(v) && String(new Types.ObjectId(v)) === v.toLowerCase(), "Invalid id");
export const slugSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and hyphens only").max(80);

/** Only https image links are accepted (no javascript:, data:, http:). */
export const httpsUrl = z.string().trim().max(1000).refine((v) => {
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
}, "Must be an https:// link");

const loc = (max: number) => z.object({ en: z.string().trim().max(max).optional(), es: z.string().trim().max(max).optional() }).strict();
const cents = z.number().int().min(0).max(100_000_000);

export const categoryBase = z
  .object({
    slug: slugSchema,
    name: z.object({ en: z.string().trim().min(1).max(120), es: z.string().trim().max(120).optional() }).strict(),
    description: loc(1000),
    parent: objectId.nullable(),
    image: httpsUrl.nullable(),
    sortOrder: z.number().int().min(-10000).max(10000),
    active: z.boolean(),
    showOnHome: z.boolean(),
  })
  .strict();

export const categoryCreate = categoryBase.partial().required({ name: true });
export const categoryUpdate = categoryBase.partial();

const image = z.object({ url: httpsUrl, alt: loc(200).optional(), width: z.number().int().positive().max(10000).optional(), height: z.number().int().positive().max(10000).optional() }).strict();
const option = z.object({ name: z.string().trim().min(1).max(40), values: z.array(z.string().trim().min(1).max(40)).min(1).max(100) }).strict();
const variant = z
  .object({
    options: z.record(z.string().max(40), z.string().max(40)),
    priceCents: cents.optional(),
    stock: z.number().min(0).max(1_000_000),
    image: httpsUrl.optional(),
  })
  .strict();

export const productBase = z
  .object({
    slug: slugSchema,
    code: z.string().trim().min(1).max(40).nullable(), // the number on the item, e.g. "7385"
    name: z.object({ en: z.string().trim().min(1).max(200), es: z.string().trim().max(200).optional() }).strict(),
    description: loc(5000),
    category: objectId,
    status: z.enum(["draft", "published", "archived"]),
    images: z.array(image).max(12),
    soldBy: z.enum(SOLD_BY),
    unitLabel: loc(60),
    priceCents: cents,
    compareAtPriceCents: cents.nullable(),
    discountPercent: z.number().min(0).max(100).nullable(),
    minQuantity: z.number().positive().max(10000),
    quantityStep: z.number().positive().max(10000),
    options: z.array(option).max(4),
    variants: z.array(variant).max(200),
    trackStock: z.boolean(),
    stock: z.number().min(0).max(1_000_000),
    lowStockThreshold: z.number().min(0).max(100000),
    stockMode: z.enum(STOCK_MODES),
    leadTimeDays: z.number().int().min(0).max(365).nullable(),
    badges: z.array(z.enum(BADGES)).max(BADGES.length),
    brand: z.string().trim().max(80).nullable(),
    saleEndsAt: z.iso.datetime({ offset: true }).nullable(), // when a sale ends (only shown as a countdown)
    weightOunces: z.number().min(0).max(100000).nullable(),
    dimensionsInches: z.object({ length: z.number().min(0).max(1000), width: z.number().min(0).max(1000), height: z.number().min(0).max(1000) }).strict().nullable(),
    seo: z.object({ title: loc(120).optional(), description: loc(300).optional() }).strict(),
  })
  .strict();

// Creating needs a name, a category and a price; everything else has a safe default.
export const productCreate = productBase.partial().required({ name: true, category: true, priceCents: true });
export const productUpdate = productBase.partial();

import { z } from "zod";
import { pick, type Lang } from "./catalogue";
import { httpsUrl } from "./admin-schemas";
import type { ContentKind, IContent } from "../models/Content";

const text = (max: number) => z.string().trim().max(max);

/** Plain text and Markdown only: raw HTML tags are refused so stored content can never carry a script. */
export const noHtml = (s: string) => !/<\/?[a-z!]/i.test(s);
const safe = (max: number) => text(max).refine(noHtml, "HTML is not allowed");

const loc = (max: number) => z.object({ en: safe(max).optional(), es: safe(max).optional() }).strict();
const locOpt = (max: number) => loc(max).optional();
const locReq = (max: number) => z.object({ en: safe(max).min(1, "Required"), es: safe(max).optional() }).strict();

/** A link inside the site ("/shop/fabrics") or to another site (https only). */
const link = z.string().trim().max(500).refine((v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//i.test(v), "Use a path like /shop or an https:// link");

export const kindSchemas = {
  page: z.object({ title: locReq(150), body: locOpt(30000) }).strict(),
  post: z
    .object({
      title: locReq(150),
      excerpt: locOpt(400),
      body: locOpt(50000), // Markdown, no raw HTML
      coverImage: httpsUrl.nullable().optional(),
      author: safe(80).optional(),
      tags: z.array(z.string().trim().toLowerCase().min(1).max(30).refine(noHtml, "HTML is not allowed")).max(10).optional(),
    })
    .strict(),
  faq: z.object({ question: locReq(300), answer: locReq(3000), group: safe(60).optional() }).strict(),
  banner: z
    .object({
      placement: z.enum(["home_hero", "announcement", "promo"]),
      title: locOpt(150),
      subtitle: locOpt(300),
      buttonLabel: locOpt(40),
      link: link.nullable().optional(),
      image: httpsUrl.nullable().optional(),
      mobileImage: httpsUrl.nullable().optional(),
    })
    .strict(),
  gallery: z.object({ image: httpsUrl, caption: locOpt(200), group: safe(60).optional() }).strict(),
  job: z
    .object({
      title: locReq(150),
      description: locOpt(5000),
      location: safe(120).optional(),
      applyEmail: z.string().trim().toLowerCase().pipe(z.email().max(254)).optional(),
      applyUrl: httpsUrl.optional(),
      closesAt: z.iso.datetime({ offset: true }).optional(),
    })
    .strict()
    .refine((j) => j.applyEmail || j.applyUrl, { message: "Say how to apply: an email or a link", path: ["applyEmail"] }),
  // Customer quotes for the home page (plain text, English).
  testimonial: z
    .object({
      name: safe(80).min(1, "Required"),
      role: safe(80).optional(),
      quote: safe(1000).min(1, "Required"),
      rating: z.number().min(0).max(5).multipleOf(0.5),
      photo: httpsUrl.nullable().optional(),
    })
    .strict(),
  // The "Deal of the month" block. Keep one active. The end date is the content item's own `endsAt`; the block disappears by itself after it.
  deal: z
    .object({
      title: safe(150).min(1, "Required"),
      text: safe(300).optional(),
      label: safe(60).optional(),
      discount: safe(40).optional(),
      buttonLabel: safe(40).optional(),
      buttonLink: link.optional(),
      productSlugs: z.array(z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80)).max(12),
    })
    .strict(),
  // The "Book an appointment on WhatsApp" block. Keep one item.
  appointment: z
    .object({
      enabled: z.boolean(),
      title: safe(120).min(1, "Required"),
      text: safe(300).optional(),
      buttonLabel: safe(40).min(1, "Required"),
      // May be empty only while the block is switched off.
      whatsapp: z.string().trim().regex(/^(\d{8,15})?$/, "Digits only, with the country code"),
      message: safe(300).optional(),
    })
    .strict()
    .refine((d) => !d.enabled || d.whatsapp.length > 0, { path: ["whatsapp"], message: "Required while the block is on" }),
  // The "Order on WhatsApp" button on product pages: the number and the ready-written message ({product} and {link} are filled in). Keep one item.
  order_whatsapp: z
    .object({
      whatsapp: z.string().trim().regex(/^\d{8,15}$/, "Digits only, with the country code"),
      message: safe(500).min(1, "Required"),
    })
    .strict(),
} as const satisfies Record<ContentKind, z.ZodType>;

const date = z.iso.datetime({ offset: true }).nullable();
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and hyphens").max(80);

export const contentCreate = z
  .object({ key: slug.optional(), data: z.unknown(), active: z.boolean().default(true), sortOrder: z.number().int().min(-10000).max(10000).default(0), startsAt: date.optional(), endsAt: date.optional() })
  .strict();

export const contentUpdate = z
  .object({ data: z.unknown(), active: z.boolean(), sortOrder: z.number().int().min(-10000).max(10000), startsAt: date, endsAt: date })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field");

/** Kinds that live at an address (a slug). */
export const KEYED_KINDS: readonly string[] = ["page", "post"];

export const isKind = (v: string): v is ContentKind => (kindSchemas as Record<string, unknown>)[v] !== undefined;

export function adminContent(c: IContent) {
  return { id: String(c._id), kind: c.kind, key: c.key ?? null, data: c.data, active: c.active, sortOrder: c.sortOrder, startsAt: c.startsAt?.toISOString() ?? null, endsAt: c.endsAt?.toISOString() ?? null, updatedAt: c.updatedAt.toISOString() };
}

type L = { en?: string; es?: string } | undefined;
const p = (v: unknown, lang: Lang) => pick(v as L, lang) || null;

/** What the public site sees: the chosen language only. */
export function publicContent(c: IContent, lang: Lang) {
  const d = c.data as Record<string, unknown>;
  const id = String(c._id);
  switch (c.kind) {
    case "page":
      return { slug: c.key, title: p(d.title, lang), body: p(d.body, lang) };
    case "post":
      return { slug: c.key, title: p(d.title, lang), excerpt: p(d.excerpt, lang), body: p(d.body, lang), coverImage: d.coverImage ?? null, author: d.author ?? null, tags: (d.tags as string[] | undefined) ?? [], publishedAt: (c.startsAt ?? c.createdAt).toISOString() };
    case "faq":
      return { id, question: p(d.question, lang), answer: p(d.answer, lang), group: d.group ?? null };
    case "banner":
      return { id, placement: d.placement, title: p(d.title, lang), subtitle: p(d.subtitle, lang), buttonLabel: p(d.buttonLabel, lang), link: d.link ?? null, image: d.image ?? null, mobileImage: d.mobileImage ?? null };
    case "gallery":
      return { id, image: d.image, caption: p(d.caption, lang), group: d.group ?? null };
    case "job":
      return { id, title: p(d.title, lang), description: p(d.description, lang), location: d.location ?? null, applyEmail: d.applyEmail ?? null, applyUrl: d.applyUrl ?? null, closesAt: d.closesAt ?? null };
    case "testimonial":
      return { id, name: d.name, role: d.role ?? null, quote: d.quote, rating: d.rating, photo: d.photo ?? null };
    case "deal":
      return { id, title: d.title, text: d.text ?? null, label: d.label ?? null, discount: d.discount ?? null, buttonLabel: d.buttonLabel ?? null, buttonLink: d.buttonLink ?? null, productSlugs: d.productSlugs ?? [], endsAt: c.endsAt ? c.endsAt.toISOString() : null };
    case "order_whatsapp":
      return { id, whatsapp: d.whatsapp, message: d.message };
    case "appointment":
      return { id, enabled: d.enabled, title: d.title, text: d.text ?? null, buttonLabel: d.buttonLabel, whatsapp: d.whatsapp, message: d.message ?? null };
  }
}

/** Active, and inside its start/end dates. */
export function visibleFilter(now = new Date()) {
  return { active: true, $and: [{ $or: [{ startsAt: { $exists: false } }, { startsAt: null }, { startsAt: { $lte: now } }] }, { $or: [{ endsAt: { $exists: false } }, { endsAt: null }, { endsAt: { $gte: now } }] }] };
}

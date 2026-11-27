import { z } from "zod";
import { noHtml } from "./content";

const safe = (max: number) => z.string().trim().max(max).refine(noHtml, "HTML is not allowed");
const loc = (max: number) => z.object({ en: safe(max).optional(), es: safe(max).optional() }).strict();

export const subscribeSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    language: z.enum(["en", "es"]).default("en"),
    source: z.string().trim().max(40).regex(/^[a-z0-9_-]*$/i).optional(), // e.g. "footer"
    website: z.string().max(200).optional(), // hidden spam trap: real visitors leave it empty
  })
  .strict();

export const confirmSchema = z.object({ token: z.string().min(20).max(200) }).strict();

export const campaignCreate = z.object({ subject: loc(200), body: loc(60000) }).strict();
export const campaignUpdate = z
  .object({ subject: loc(200), body: loc(60000) })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field");
export const campaignTest = z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(254)).optional(), language: z.enum(["en", "es"]).default("en") }).strict();

export const adminCampaign = (c: { _id: unknown; subject: { en?: string; es?: string }; body: { en?: string; es?: string }; status: string; sent: number; failed: number; skipped: number; startedAt?: Date; finishedAt?: Date; createdBy?: string; createdAt: Date; updatedAt: Date }) => ({
  id: String(c._id),
  subject: { en: c.subject?.en ?? "", es: c.subject?.es ?? "" },
  body: { en: c.body?.en ?? "", es: c.body?.es ?? "" },
  status: c.status,
  sent: c.sent,
  failed: c.failed,
  skipped: c.skipped,
  startedAt: c.startedAt?.toISOString() ?? null,
  finishedAt: c.finishedAt?.toISOString() ?? null,
  createdBy: c.createdBy ?? null,
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
});

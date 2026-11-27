import { z } from "zod";
import { normalizePhone } from "./phone";

const text = (max: number) => z.string().trim().max(max);
const phone = text(30).min(7, "Enter a phone number we can reach you on").regex(/^[0-9+()\-.\s]+$/, "Digits, spaces, + ( ) - only");
const start = z.iso.datetime({ offset: true });

const customer = z
  .object({ name: text(120).min(1, "Required"), email: z.string().trim().toLowerCase().pipe(z.email().max(254)), phone })
  .strict();

const optIns = { smsOptIn: z.boolean().default(false), whatsappOptIn: z.boolean().default(false) };
const needPhone = (b: { smsOptIn: boolean; whatsappOptIn: boolean; customer: { phone: string } }, ctx: z.RefinementCtx) => {
  if ((b.smsOptIn || b.whatsappOptIn) && !normalizePhone(b.customer.phone)) ctx.addIssue({ code: "custom", path: ["customer", "phone"], message: "Enter a valid phone number to get text updates" });
};

export const bookingCreate = z
  .object({ serviceSlug: z.string().trim().toLowerCase().max(80), start, customer, notes: text(500).optional(), acceptedTerms: z.literal(true, { error: "You must accept the booking terms" }), ...optIns })
  .strict()
  .superRefine(needPhone);

/** Staff entering a phone, WhatsApp or walk-in booking. Opening hours and notice rules are not enforced; double-booking still is. */
export const staffBookingCreate = z
  .object({ serviceSlug: z.string().trim().toLowerCase().max(80), start, customer, notes: text(500).optional(), status: z.enum(["pending", "confirmed"]).default("confirmed"), notifyCustomer: z.boolean().default(true), ...optIns })
  .strict()
  .superRefine(needPhone);

export const cancelBody = z.object({ token: z.string().min(10).max(200).optional() }).strict();

export const staffBookingUpdate = z
  .object({ status: z.enum(["confirmed", "cancelled", "completed", "no_show"]), note: text(300).optional(), notifyCustomer: z.boolean().default(true) })
  .strict();

const loc = (max: number) => z.object({ en: text(max).optional(), es: text(max).optional() }).strict();
const five = (n: number) => n % 5 === 0;

const serviceBase = {
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  name: z.object({ en: text(120).min(1), es: text(120).optional() }).strict(),
  description: loc(2000),
  image: z.string().trim().max(1000).refine((v) => { try { return new URL(v).protocol === "https:"; } catch { return false; } }, "Must be an https:// link").nullable(),
  durationMinutes: z.number().int().min(5).max(600).refine(five, "Must be a multiple of 5"),
  bufferMinutes: z.number().int().min(0).max(240).refine(five, "Must be a multiple of 5"),
  priceCents: z.number().int().min(0).max(100_000_000).nullable(), // null = price on request
  capacity: z.number().int().min(1).max(20),
  active: z.boolean(),
  sortOrder: z.number().int().min(-1000).max(1000),
};

export const serviceCreate = z
  .object({ ...serviceBase, image: serviceBase.image.optional(), priceCents: serviceBase.priceCents.optional(), bufferMinutes: serviceBase.bufferMinutes.default(0), capacity: serviceBase.capacity.default(1), active: serviceBase.active.default(true), sortOrder: serviceBase.sortOrder.default(0), description: serviceBase.description.default({}) })
  .strict();

export const serviceUpdate = z
  .object(serviceBase)
  .omit({ slug: true })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field");

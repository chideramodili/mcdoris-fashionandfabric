import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

const base = {
  label: text(40).optional(),
  name: text(120).min(1, "Required"),
  phone: text(30).optional(),
  line1: text(120).min(1, "Required"),
  line2: text(120).optional(),
  city: text(80).min(1, "Required"),
  state: text(40).min(1, "Required"),
  postalCode: text(20).min(1, "Required"),
  country: z.string().trim().length(2).transform((v) => v.toUpperCase()),
  isDefault: z.boolean().optional(),
};

type Addr = { state: string; postalCode: string; country: string };

function usRules(a: Partial<Addr>, ctx: z.RefinementCtx) {
  if (a.country !== "US") return;
  if (a.state !== undefined && !/^[A-Za-z]{2}$/.test(a.state)) ctx.addIssue({ code: "custom", path: ["state"], message: "Use the 2-letter state code, e.g. MD" });
  if (a.postalCode !== undefined && !/^\d{5}(-\d{4})?$/.test(a.postalCode)) ctx.addIssue({ code: "custom", path: ["postalCode"], message: "Enter a valid ZIP code" });
}

export const addressCreate = z.object(base).strict().superRefine(usRules);
export const addressUpdate = z.object(base).partial().strict().superRefine(usRules);

export const profileUpdate = z
  .object({
    name: text(120).min(1),
    phone: text(30).nullable(),
    language: z.enum(["en", "es"]),
    marketingConsent: z.boolean(),
  })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field");

export const MAX_ADDRESSES = 10;

import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);
const cents = z.number().int().min(1).max(10_000_000);
const date = z.iso.datetime({ offset: true });

const base = {
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{3,30}$/, "3-30 letters, numbers, - or _").transform((v) => v.toUpperCase()),
  description: text(200).optional(),
  type: z.enum(["percent", "fixed", "free_shipping"]),
  percentOff: z.number().int().min(1).max(100).optional(),
  amountOffCents: cents.optional(),
  maxDiscountCents: cents.nullable().optional(),
  minSubtotalCents: z.number().int().min(0).max(10_000_000).default(0),
  startsAt: date.nullable().optional(),
  endsAt: date.nullable().optional(),
  maxUses: z.number().int().min(1).max(1_000_000).nullable().optional(),
  perCustomerLimit: z.number().int().min(1).max(1000).nullable().optional(),
  active: z.boolean().default(true),
};

function dates(b: { startsAt?: string | null; endsAt?: string | null }, ctx: z.RefinementCtx) {
  if (b.startsAt && b.endsAt && new Date(b.endsAt) <= new Date(b.startsAt)) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Must be after the start date" });
}

export const couponCreate = z
  .object(base)
  .strict()
  .superRefine((b, ctx) => {
    if (b.type === "percent" && b.percentOff == null) ctx.addIssue({ code: "custom", path: ["percentOff"], message: "Required for a percent coupon" });
    if (b.type === "fixed" && b.amountOffCents == null) ctx.addIssue({ code: "custom", path: ["amountOffCents"], message: "Required for a fixed-amount coupon" });
    if (b.type !== "percent" && b.percentOff != null) ctx.addIssue({ code: "custom", path: ["percentOff"], message: "Only for a percent coupon" });
    if (b.type !== "fixed" && b.amountOffCents != null) ctx.addIssue({ code: "custom", path: ["amountOffCents"], message: "Only for a fixed-amount coupon" });
    if (b.type !== "percent" && b.maxDiscountCents != null) ctx.addIssue({ code: "custom", path: ["maxDiscountCents"], message: "Only for a percent coupon" });
    dates(b, ctx);
  });

/** The code and the type cannot change once created (delete and recreate instead). */
export const couponUpdate = z
  .object({ ...base, minSubtotalCents: base.minSubtotalCents.unwrap(), active: z.boolean() })
  .omit({ code: true, type: true })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .superRefine(dates);

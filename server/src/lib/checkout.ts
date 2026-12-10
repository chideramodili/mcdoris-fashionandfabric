import { z } from "zod";
import type { Types } from "mongoose";
import { objectId } from "./admin-schemas";
import { ApiError } from "./errors";
import { normalizePhone } from "./phone";
import { lineTotal } from "./money";
import { availableFor, unitPriceCents } from "./pricing";
import { liveRates } from "./usps";
import { ratesFor, totalWeightOunces, type ShippingRate } from "./shipping";
import { computeTax } from "./tax";
import type { Settings } from "./settings";
import { NO_ADJUSTMENTS, type Adjustments } from "./discounts";
import type { Hold } from "./stock";
import { Product } from "../models/Product";

const text = (max: number) => z.string().trim().max(max);
const country = z.string().trim().length(2).transform((v) => v.toUpperCase());

/** Enough to price shipping and tax. Extra fields (the full address) are allowed and ignored. */
export const rateAddressSchema = z
  .object({ country, state: text(40).optional(), postalCode: text(20).optional() })
  .loose()
  .superRefine((a, ctx) => {
    if (a.country === "US" && !/^[A-Za-z]{2}$/.test(a.state ?? "")) ctx.addIssue({ code: "custom", path: ["state"], message: "Use the 2-letter state code, e.g. MD" });
  });

export const addressSchema = z
  .object({
    name: text(120).min(1, "Required"),
    line1: text(120).min(1, "Required"),
    line2: text(120).optional(),
    city: text(80).min(1, "Required"),
    state: text(40).min(1, "Required"),
    postalCode: text(20).min(1, "Required"),
    country,
  })
  .strict()
  .superRefine((a, ctx) => {
    if (a.country === "US") {
      if (!/^[A-Za-z]{2}$/.test(a.state)) ctx.addIssue({ code: "custom", path: ["state"], message: "Use the 2-letter state code, e.g. MD" });
      if (!/^\d{5}(-\d{4})?$/.test(a.postalCode)) ctx.addIssue({ code: "custom", path: ["postalCode"], message: "Enter a valid ZIP code" });
    }
  });

export type PricedLine = {
  itemId: string;
  product: Types.ObjectId;
  variantId?: Types.ObjectId;
  name: string;
  variantLabel?: string;
  image?: string;
  soldBy: string;
  unitLabel?: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  weightOunces?: number;
};

export type PricedCart = { lines: PricedLine[]; subtotalCents: number; holds: Hold[]; weightOunces: number };

type CartLike = { items: { _id: unknown; product: unknown; variantId?: unknown; quantity: number }[] };

/** Prices the cart from the live catalogue and refuses (409) if anything cannot be sold right now. */
export async function priceCart(cart: CartLike | null, settings: Settings): Promise<PricedCart> {
  if (!cart || cart.items.length === 0) throw new ApiError(409, "EMPTY_CART", "Your cart is empty.");
  const products = await Product.find({ _id: { $in: cart.items.map((i) => String(i.product)) } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const problems: Record<string, string> = {};
  const lines: PricedLine[] = [];
  const holds: Hold[] = [];

  for (const item of cart.items) {
    const itemId = String(item._id);
    const p = byId.get(String(item.product));
    if (!p || p.status !== "published") {
      problems[itemId] = "No longer available";
      continue;
    }
    const hasVariants = (p.variants?.length ?? 0) > 0;
    const variant = item.variantId ? p.variants?.find((v) => String(v._id) === String(item.variantId)) : undefined;
    if (hasVariants && !variant) {
      problems[itemId] = "This option is no longer available";
      continue;
    }
    const available = availableFor(p, item.variantId ? String(item.variantId) : null);
    if (available !== null && item.quantity > available) {
      problems[itemId] = available <= 0 ? "Out of stock" : `Only ${available} available`;
      continue;
    }
    const unit = unitPriceCents(p, variant);
    lines.push({
      itemId,
      product: p._id,
      variantId: variant?._id,
      name: p.name.en,
      variantLabel: variant ? Object.values(variant.options).join(" / ") : undefined,
      image: variant?.image ?? p.images?.[0]?.url,
      soldBy: p.soldBy,
      unitLabel: p.unitLabel?.en,
      quantity: item.quantity,
      unitPriceCents: unit,
      lineTotalCents: lineTotal(unit, item.quantity),
      weightOunces: p.weightOunces ?? undefined,
    });
    if (available !== null) holds.push({ product: p._id, variantId: variant?._id ?? null, quantity: item.quantity });
  }

  if (Object.keys(problems).length) {
    throw new ApiError(409, "CART_INVALID", "Some items in your cart need attention before you can pay.", problems);
  }
  return {
    lines,
    holds,
    subtotalCents: lines.reduce((t, l) => t + l.lineTotalCents, 0),
    weightOunces: totalWeightOunces(lines, settings.shipping.defaultItemWeightOunces),
  };
}

export type Address = { country: string; state?: string; postalCode?: string };

export async function listRates(settings: Settings, priced: PricedCart, address: Address) {
  const result = ratesFor(settings.shipping, address.country, priced.weightOunces, priced.subtotalCents);
  const live = await liveRates(settings.shipping, address.country, address.postalCode, priced.weightOunces);
  if (!live) return result;
  // Live USPS prices replace the flat "zone:" option; pickup stays. Free-shipping rules still apply to the cheapest live option.
  const zone = result.rates.find((r) => r.id.startsWith("zone:"));
  const others = result.rates.filter((r) => !r.id.startsWith("zone:"));
  const cheapest = Math.min(...live.map((r) => r.priceCents));
  const freeApplies = !!zone?.free;
  const shipped = live.map((r) => (freeApplies && r.priceCents === cheapest ? { ...r, priceCents: 0, free: true, label: `Free shipping (${r.label})` } : r));
  return { rates: [...shipped, ...others] };
}

export type Totals = {
  subtotalCents: number;
  discountCents: number;
  loyaltyDiscountCents: number;
  shippingCents: number;
  taxCents: number;
  taxLabel: string;
  taxBasisPoints: number;
  totalCents: number;
};

/** Picks the chosen rate (recomputed now, never trusted from the browser) and adds shipping and tax. */
export async function computeTotals(settings: Settings, priced: PricedCart, address: Address | null, rateId: string, adj: Adjustments = NO_ADJUSTMENTS): Promise<{ rate: ShippingRate; totals: Totals }> {
  const isPickup = rateId === "pickup";
  const dest = address ?? { country: settings.store.address.country, state: settings.store.address.state };
  if (!address && !isPickup) throw new ApiError(422, "VALIDATION_ERROR", "Shipping address is required.", { shippingAddress: "Required" });

  const result = await listRates(settings, priced, dest);
  const rate = result.rates.find((r) => r.id === rateId);
  if (!rate) {
    if (result.problem && !isPickup) {
      throw new ApiError(422, "SHIPPING_UNAVAILABLE", "We can't price shipping to this address automatically. Please contact us for a quote.");
    }
    throw new ApiError(409, "STALE_RATE", "That shipping option is no longer available. Please choose again.");
  }

  const shippingCents = adj.freeShipping ? 0 : rate.priceCents;
  const discountCents = adj.couponDiscountCents;
  const loyaltyDiscountCents = adj.loyaltyDiscountCents;
  const taxableItems = Math.max(0, priced.subtotalCents - discountCents - loyaltyDiscountCents);
  const tax = computeTax(settings.tax, {
    country: dest.country,
    state: dest.state ?? "",
    itemsCents: taxableItems,
    shippingCents,
    isPickup,
    storeState: settings.store.address.state,
  });
  return {
    rate,
    totals: {
      subtotalCents: priced.subtotalCents,
      discountCents,
      loyaltyDiscountCents,
      shippingCents,
      taxCents: tax.amountCents,
      taxLabel: tax.label,
      taxBasisPoints: tax.rateBasisPoints,
      totalCents: priced.subtotalCents - discountCents - loyaltyDiscountCents + shippingCents + tax.amountCents,
    },
  };
}

const usd = (amount: number) => ({ amount, currency: "USD" as const });

export function totalsJson(t: Totals) {
  return {
    subtotal: usd(t.subtotalCents),
    discount: usd(t.discountCents),
    loyaltyDiscount: usd(t.loyaltyDiscountCents),
    shipping: usd(t.shippingCents),
    tax: usd(t.taxCents),
    taxLabel: t.taxLabel,
    total: usd(t.totalCents),
  };
}

export const rateJson = (r: ShippingRate) => ({ id: r.id, label: r.label, price: usd(r.priceCents), estimatedDays: r.estimatedDays, type: r.type, free: r.free });

export const checkoutOrderSchema = z
  .object({
    contact: z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(254)), phone: text(30).optional() }).strict(),
    shippingAddress: addressSchema.nullable().optional(),
    billingAddress: z.unknown().optional(), // reserved: Clover collects billing details on its own page
    shippingRateId: z.string().min(1).max(60),
    paymentMethod: z.enum(["card", "paypal", "zelle"]).default("card"), // "zelle" = pay by Zelle, staff confirm when the money arrives
    notes: text(500).optional(),
    acceptedTerms: z.literal(true, { error: "You must accept the terms to continue" }),
    marketingOptIn: z.boolean().default(false),
    smsOptIn: z.boolean().default(false), // "text me order updates"
    whatsappOptIn: z.boolean().default(false),
    createAccount: z.boolean().default(false),
    redeemPoints: z.number().int().min(0).max(10_000_000).default(0),
  })
  .strict()
  .superRefine((b, ctx) => {
    if ((b.smsOptIn || b.whatsappOptIn) && !(b.contact.phone && normalizePhone(b.contact.phone))) {
      ctx.addIssue({ code: "custom", path: ["contact", "phone"], message: "Enter a valid phone number to get text updates" });
    }
    if (b.shippingRateId !== "pickup" && !b.shippingAddress) ctx.addIssue({ code: "custom", path: ["shippingAddress"], message: "Required" });
  });

export { objectId };

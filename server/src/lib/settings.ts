import { z } from "zod";
import { connectDb } from "./db";
import { Setting } from "../models/Setting";

const cents = z.number().int().min(0).max(10_000_000);
const text = (max: number) => z.string().trim().max(max);

export const storeSchema = z
  .object({
    name: text(120),
    tagline: text(200),
    address: z.object({ line1: text(120), city: text(80), state: text(40), postalCode: text(20), country: z.string().length(2) }).strict(),
    phones: z.array(text(30)).max(5),
    whatsapp: text(30), // international format, e.g. +12024138520
    email: text(254),
    notificationEmail: text(254), // where new-order alerts go
    alertEmails: z.array(text(254)).max(5).default([]), // extra people who get new-order and stock alerts
    alertPhones: z.array(text(30)).max(5).default([]), // numbers that get stock alerts by text (international format, +1...)
    hours: z.array(z.object({ days: text(40), hours: text(40) }).strict()).max(10),
    social: z.object({ facebook: text(300), instagram: text(300), youtube: text(300) }).strict(),
  })
  .strict();

const zoneSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,30}$/),
    name: text(60),
    countries: z.array(z.string().regex(/^([A-Z]{2}|\*)$/)).min(1).max(250), // "*" = every other country
    brackets: z
      .array(z.object({ upToOunces: z.number().positive().max(100000), priceCents: cents }).strict())
      .min(1)
      .max(20),
    estimatedDays: text(40),
  })
  .strict();

const liveSchema = z
  .object({
    enabled: z.boolean(), // true = US addresses get live USPS prices (needs SHIPPING_PROVIDER); false = flat-rate table
    originPostalCode: z.string().regex(/^\d{5}$/), // the ZIP the parcels leave from
    package: z.object({ lengthIn: z.number().positive().max(108), widthIn: z.number().positive().max(108), heightIn: z.number().positive().max(108) }).strict(),
    services: z
      .array(z.object({ mailClass: z.enum(["USPS_GROUND_ADVANTAGE", "PRIORITY_MAIL"]), label: text(60), estimatedDays: text(40) }).strict())
      .min(1)
      .max(4),
    markupCents: cents, // added on top of the USPS price (packing materials, etc.)
  })
  .strict();

export const shippingSchema = z
  .object({
    confirmedByClient: z.boolean(), // false = prices are still placeholders
    defaultItemWeightOunces: z.number().positive().max(10000), // used when a product has no weight
    handlingCents: cents,
    freeShippingOverCents: cents.nullable(),
    freeShippingZoneIds: z.array(z.string()).max(20),
    zones: z.array(zoneSchema).min(1).max(20),
    pickup: z.object({ enabled: z.boolean(), label: text(120) }).strict(),
    live: liveSchema,
  })
  .strict()
  .superRefine((s, ctx) => {
    const ids = new Set<string>();
    let wildcard = 0;
    s.zones.forEach((z, i) => {
      if (ids.has(z.id)) ctx.addIssue({ code: "custom", path: ["zones", i, "id"], message: "Duplicate zone id" });
      ids.add(z.id);
      if (z.countries.includes("*")) wildcard++;
      for (let b = 1; b < z.brackets.length; b++) {
        if (z.brackets[b]!.upToOunces <= z.brackets[b - 1]!.upToOunces) {
          ctx.addIssue({ code: "custom", path: ["zones", i, "brackets", b], message: "Weight limits must increase" });
        }
      }
    });
    if (wildcard > 1) ctx.addIssue({ code: "custom", path: ["zones"], message: "Only one zone can cover 'all other countries'" });
  });

export const taxSchema = z
  .object({
    enabled: z.boolean(),
    label: text(40),
    rateBasisPoints: z.number().int().min(0).max(3000), // 600 = 6.00%
    states: z.array(z.string().regex(/^[A-Z]{2}$/)).max(60), // US states where it is charged
    taxShipping: z.boolean(),
  })
  .strict();

export const loyaltySchema = z
  .object({
    enabled: z.boolean(),
    confirmedByClient: z.boolean(),
    pointsPerDollar: z.number().int().min(0).max(100), // points earned per $1 paid for products
    centsPerPoint: z.number().int().min(1).max(100), // what one point is worth when spent
    minRedeemPoints: z.number().int().min(0).max(1000000),
    maxRedeemPercent: z.number().int().min(0).max(100), // at most this share of the products total can be paid with points
  })
  .strict();

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM, e.g. 09:00");

export const bookingSchema = z
  .object({
    enabled: z.boolean(),
    confirmedByClient: z.boolean(),
    timezone: z.string().min(3).max(60).refine((tz) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "Unknown time zone"),
    slotMinutes: z.number().int().min(5).max(240).refine((n) => n % 5 === 0, "Must be a multiple of 5"),
    leadHours: z.number().int().min(0).max(720), // how far ahead a customer must book
    maxDaysAhead: z.number().int().min(1).max(365),
    cancelHoursBefore: z.number().int().min(0).max(720), // customers can cancel online until this many hours before
    autoConfirm: z.boolean(), // false = every online booking waits for staff to confirm
    hours: z.array(z.object({ day: z.number().int().min(0).max(6), open: hhmm.nullable(), close: hhmm.nullable() }).strict()).max(7),
    closedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(200),
  })
  .strict()
  .superRefine((b, ctx) => {
    const seen = new Set<number>();
    b.hours.forEach((h, i) => {
      if (seen.has(h.day)) ctx.addIssue({ code: "custom", path: ["hours", i, "day"], message: "Duplicate day" });
      seen.add(h.day);
      if ((h.open === null) !== (h.close === null)) ctx.addIssue({ code: "custom", path: ["hours", i], message: "Set both open and close, or neither (closed)" });
      if (h.open && h.close && h.open >= h.close) ctx.addIssue({ code: "custom", path: ["hours", i, "close"], message: "Closing time must be after opening time" });
    });
  });

export const paymentsSchema = z
  .object({
    zelle: z
      .object({
        enabled: z.boolean(), // "Pay with Zelle" at checkout; staff mark the order paid when the money arrives
        recipient: text(120), // the Zelle email or phone customers send to
        instructions: text(600),
        holdHours: z.number().int().min(1).max(168), // how long the items are kept for an unpaid Zelle order
      })
      .strict(),
    paypal: z.object({ enabled: z.boolean() }).strict().default({ enabled: false }), // "Pay with PayPal" at checkout (also needs PAYPAL_PROVIDER on the server)
  })
  .strict();

export const messagingSchema = z.object({ smsEnabled: z.boolean(), whatsappEnabled: z.boolean() }).strict();

export const abandonedCartSchema = z
  .object({
    enabled: z.boolean(),
    confirmedByClient: z.boolean(),
    delayHours: z.number().int().min(1).max(72), // wait this long after the last cart change before the first reminder
    maxReminders: z.number().int().min(1).max(2),
    secondDelayHours: z.number().int().min(24).max(240), // second reminder, counted from the first
    couponCode: z.string().trim().toUpperCase().max(30), // optional code mentioned in the reminder ("" = none)
  })
  .strict();

export const newsletterSchema = z
  .object({
    enabled: z.boolean(), // shows the sign-up form and allows sending
    confirmedByClient: z.boolean(),
    welcomeCouponEnabled: z.boolean(), // each new confirmed subscriber gets their own one-time code
    welcomePercent: z.number().int().min(1).max(100),
    welcomeMinSubtotalCents: z.number().int().min(0).max(10000000),
    welcomeValidDays: z.number().int().min(1).max(365),
  })
  .strict();

export const settingsSchema = z
  .object({ store: storeSchema, shipping: shippingSchema, tax: taxSchema, loyalty: loyaltySchema, booking: bookingSchema, messaging: messagingSchema, abandonedCart: abandonedCartSchema, newsletter: newsletterSchema, payments: paymentsSchema, languages: z.array(z.enum(["en", "es"])).min(1) })
  .strict();

export type Settings = z.infer<typeof settingsSchema>;
export type PaymentsSettings = z.infer<typeof paymentsSchema>;
export type ShippingSettings = z.infer<typeof shippingSchema>;
export type NewsletterSettings = z.infer<typeof newsletterSchema>;
export type AbandonedCartSettings = z.infer<typeof abandonedCartSchema>;
export type BookingSettings = z.infer<typeof bookingSchema>;
export type LoyaltySettings = z.infer<typeof loyaltySchema>;
export type TaxSettings = z.infer<typeof taxSchema>;

/**
 * Starting values. Everything marked PLACEHOLDER must be confirmed by the client and then edited in the admin
 * (Settings) or via PATCH /api/v1/admin/settings. Nothing here is a real business decision.
 */
export const DEFAULT_SETTINGS: Settings = {
  store: {
    name: "McDoris Fashion & Fabrics",
    tagline: "…the most famous fashion designer in the DMV Area",
    address: { line1: "7635 New Hampshire Avenue", city: "Takoma Park", state: "MD", postalCode: "20912", country: "US" },
    phones: ["+12024138520"],
    whatsapp: "+12409409615",
    email: "", // PLACEHOLDER
    notificationEmail: "", // PLACEHOLDER: client gave mcfashionhub@gmal.com (typo?), confirm the spelling before using
    alertEmails: [],
    alertPhones: [],
    hours: [
      { days: "Monday - Friday", hours: "9AM - 6PM" },
      { days: "Saturday", hours: "9AM - 5PM" },
      { days: "Sunday", hours: "Closed" },
    ],
    social: { facebook: "https://www.facebook.com/mcdorisfashion", instagram: "https://www.instagram.com/mcdorisfashion", youtube: "" },
  },
  shipping: {
    confirmedByClient: false,
    defaultItemWeightOunces: 16, // PLACEHOLDER
    handlingCents: 0,
    freeShippingOverCents: 30000, // client: free shipping on US purchases over $300
    freeShippingZoneIds: ["us"],
    zones: [
      // PLACEHOLDER prices, to be replaced with real USPS-based rates or the client's chosen flat rates.
      { id: "us", name: "United States", countries: ["US"], estimatedDays: "3-7 business days", brackets: [{ upToOunces: 16, priceCents: 800 }, { upToOunces: 48, priceCents: 1200 }, { upToOunces: 160, priceCents: 2000 }] },
      { id: "ca", name: "Canada", countries: ["CA"], estimatedDays: "7-14 business days", brackets: [{ upToOunces: 16, priceCents: 1800 }, { upToOunces: 48, priceCents: 2800 }, { upToOunces: 160, priceCents: 4500 }] },
      { id: "intl", name: "International", countries: ["*"], estimatedDays: "10-21 business days", brackets: [{ upToOunces: 16, priceCents: 2500 }, { upToOunces: 48, priceCents: 4000 }, { upToOunces: 160, priceCents: 7000 }] },
    ],
    pickup: { enabled: false, label: "Pick up at our Takoma Park store" },
    live: {
      enabled: true, // client chose live USPS prices; works once SHIPPING_PROVIDER and the USPS credentials are set
      originPostalCode: "20912", // client: ships from 20912
      package: { lengthIn: 12, widthIn: 10, heightIn: 4 }, // PLACEHOLDER
      services: [
        { mailClass: "USPS_GROUND_ADVANTAGE", label: "USPS Ground Advantage", estimatedDays: "2-5 business days" },
        { mailClass: "PRIORITY_MAIL", label: "USPS Priority Mail", estimatedDays: "1-3 business days" },
      ],
      markupCents: 0,
    },
  },
  tax: {
    enabled: true, // client: 6% Maryland sales tax on products (services are not charged online)
    label: "Sales tax",
    rateBasisPoints: 600,
    states: ["MD"],
    taxShipping: false,
  },
  loyalty: {
    enabled: false, // PLACEHOLDER: off until the client decides the rules
    confirmedByClient: false,
    pointsPerDollar: 1, // PLACEHOLDER: 1 point per $1
    centsPerPoint: 1, // PLACEHOLDER: 100 points = $1
    minRedeemPoints: 500, // PLACEHOLDER
    maxRedeemPercent: 50, // PLACEHOLDER
  },
  booking: {
    enabled: true,
    confirmedByClient: false, // hours and cancellation confirmed; booking window (how far ahead) still to be confirmed
    timezone: "America/New_York",
    slotMinutes: 30,
    leadHours: 12,
    maxDaysAhead: 60,
    cancelHoursBefore: 48,
    autoConfirm: true,
    hours: [
      { day: 0, open: null, close: null },
      { day: 1, open: "10:00", close: "18:00" },
      { day: 2, open: "10:00", close: "18:00" },
      { day: 3, open: "10:00", close: "18:00" },
      { day: 4, open: "10:00", close: "18:00" },
      { day: 5, open: "10:00", close: "18:00" },
      { day: 6, open: "10:00", close: "17:00" },
    ],
    closedDates: ["2026-12-25", "2027-01-01", "2027-11-25", "2027-12-25", "2028-01-01"], // Christmas, New Year, Thanksgiving; add the next years' dates as they come
  },
  messaging: { smsEnabled: false, whatsappEnabled: false }, // PLACEHOLDER: off until Twilio and the WhatsApp templates are set up
  abandonedCart: { enabled: false, confirmedByClient: false, delayHours: 3, maxReminders: 1, secondDelayHours: 48, couponCode: "" }, // PLACEHOLDER
  newsletter: { enabled: false, confirmedByClient: false, welcomeCouponEnabled: false, welcomePercent: 10, welcomeMinSubtotalCents: 0, welcomeValidDays: 30 }, // PLACEHOLDER: the client decides the welcome offer
  payments: { zelle: { enabled: false, recipient: "", instructions: "Send the exact total with Zelle and put your order number in the note. We confirm your order as soon as we see the payment.", holdHours: 48 }, paypal: { enabled: false } }, // PLACEHOLDER: Zelle off (cannot confirm itself); PayPal off until the client's PayPal account is connected
  languages: ["en"], // client chose English only for launch
};

function isPlain(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Stored values win over defaults, section by section (arrays are replaced whole). */
export function mergeSettings(base: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = isPlain(v) && isPlain(base[k]) ? mergeSettings(base[k] as Record<string, unknown>, v) : v;
  return out;
}

export async function getSettings(): Promise<Settings> {
  await connectDb();
  const doc = await Setting.findById("store").lean();
  const merged = mergeSettings(DEFAULT_SETTINGS as unknown as Record<string, unknown>, (doc?.data ?? {}) as Record<string, unknown>);
  const parsed = settingsSchema.safeParse(merged);
  if (!parsed.success) {
    // Never take the shop down because of a bad saved value: log it and fall back to the defaults.
    console.error("Stored settings are invalid, using defaults:", parsed.error.issues);
    return DEFAULT_SETTINGS;
  }
  return parsed.data;
}

export async function saveSettingsSection(section: "store" | "shipping" | "tax" | "loyalty" | "booking" | "messaging" | "abandonedCart" | "newsletter" | "payments" | "languages", value: unknown, by: string): Promise<void> {
  await connectDb();
  await Setting.updateOne({ _id: "store" }, { $set: { [`data.${section}`]: value, updatedBy: by } }, { upsert: true });
}

/** What the public site may see. */
export function publicSettings(s: Settings) {
  return {
    store: { name: s.store.name, tagline: s.store.tagline, address: s.store.address, phones: s.store.phones, whatsapp: s.store.whatsapp, email: s.store.email, hours: s.store.hours, social: s.store.social },
    freeShippingOverCents: s.shipping.freeShippingOverCents,
    pickupEnabled: s.shipping.pickup.enabled,
    loyalty: { enabled: s.loyalty.enabled, pointsPerDollar: s.loyalty.pointsPerDollar, centsPerPoint: s.loyalty.centsPerPoint, minRedeemPoints: s.loyalty.minRedeemPoints, maxRedeemPercent: s.loyalty.maxRedeemPercent },
    booking: { enabled: s.booking.enabled, timezone: s.booking.timezone, leadHours: s.booking.leadHours, maxDaysAhead: s.booking.maxDaysAhead, cancelHoursBefore: s.booking.cancelHoursBefore, hours: s.booking.hours, closedDates: s.booking.closedDates },
    messaging: s.messaging,
    payments: { zelle: s.payments.zelle.enabled, paypal: s.payments.paypal.enabled },
    newsletter: { enabled: s.newsletter.enabled, welcomeOffer: s.newsletter.welcomeCouponEnabled ? { percentOff: s.newsletter.welcomePercent, minSubtotalCents: s.newsletter.welcomeMinSubtotalCents } : null },
    languages: s.languages,
    currency: "USD" as const,
  };
}

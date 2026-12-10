import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, mergeSettings, settingsSchema, shippingSchema, type Settings } from "../src/lib/settings";
import { BASE_SETTINGS } from "./fixtures";
import { ratesFor, totalWeightOunces } from "../src/lib/shipping";
import { computeTax } from "../src/lib/tax";
import { computeTotals, checkoutOrderSchema, rateAddressSchema, addressSchema, type PricedCart } from "../src/lib/checkout";
import { buildLineItems, parseWebhook, verifySignature } from "../src/lib/payments/clover";
import { ApiError } from "../src/lib/errors";

const settings = (over: Partial<Settings> = {}): Settings => ({ ...BASE_SETTINGS, ...over });
const priced = (subtotalCents: number, weightOunces: number): PricedCart => ({ lines: [], holds: [], subtotalCents, weightOunces });

describe("shipping rates (flat rate by zone and weight)", () => {
  const cfg = BASE_SETTINGS.shipping;
  it("matches the zone and weight bracket", () => {
    expect(ratesFor(cfg, "US", 10, 5000).rates[0]).toMatchObject({ id: "zone:us", priceCents: 800 });
    expect(ratesFor(cfg, "US", 40, 5000).rates[0]).toMatchObject({ priceCents: 1200 });
    expect(ratesFor(cfg, "CA", 10, 5000).rates[0]).toMatchObject({ id: "zone:ca", priceCents: 1800 });
    expect(ratesFor(cfg, "NG", 10, 5000).rates[0]).toMatchObject({ id: "zone:intl", priceCents: 2500 });
    expect(ratesFor(cfg, "us", 10, 5000).rates[0]!.id).toBe("zone:us"); // lower-case country code
  });
  it("reports parcels that are too heavy instead of guessing", () => {
    const r = ratesFor(cfg, "US", 500, 5000);
    expect(r.problem).toBe("TOO_HEAVY");
    expect(r.rates).toHaveLength(0);
  });
  it("applies free shipping only above the threshold and only in eligible zones", () => {
    const free = { ...cfg, freeShippingOverCents: 10000 };
    expect(ratesFor(free, "US", 10, 10000).rates[0]).toMatchObject({ priceCents: 0, free: true });
    expect(ratesFor(free, "US", 10, 9999).rates[0]).toMatchObject({ priceCents: 800, free: false });
    expect(ratesFor(free, "CA", 10, 20000).rates[0]).toMatchObject({ free: false });
  });
  it("adds handling and offers pickup when enabled", () => {
    const cfg2 = { ...cfg, handlingCents: 150, pickup: { enabled: true, label: "Pickup" } };
    const r = ratesFor(cfg2, "US", 10, 5000).rates;
    expect(r.map((x) => x.id)).toEqual(["zone:us", "pickup"]);
    expect(r[0]!.priceCents).toBe(950);
    expect(r[1]!.priceCents).toBe(0);
  });
  it("uses a default weight when a product has none", () => {
    expect(totalWeightOunces([{ quantity: 2, weightOunces: 8 }, { quantity: 1 }], 16)).toBe(32);
  });
});

describe("sales tax", () => {
  const cfg = { enabled: true, label: "Sales tax", rateBasisPoints: 600, states: ["MD"], taxShipping: false };
  const base = { country: "US", state: "MD", itemsCents: 10000, shippingCents: 800, isPickup: false, storeState: "MD" };
  it("is off until switched on", () => expect(computeTax({ ...cfg, enabled: false }, base).amountCents).toBe(0));
  it("charges 6% on items for listed states, rounded half up", () => {
    expect(computeTax(cfg, base).amountCents).toBe(600);
    expect(computeTax(cfg, { ...base, itemsCents: 1999 }).amountCents).toBe(120); // 119.94 -> 120
    expect(computeTax(cfg, { ...base, state: "md" }).amountCents).toBe(600);
  });
  it("skips other states and other countries", () => {
    expect(computeTax(cfg, { ...base, state: "VA" }).amountCents).toBe(0);
    expect(computeTax(cfg, { ...base, country: "CA", state: "MD" }).amountCents).toBe(0);
  });
  it("can include shipping, and taxes pickup at the store's state", () => {
    expect(computeTax({ ...cfg, taxShipping: true }, base).amountCents).toBe(648);
    expect(computeTax(cfg, { ...base, state: "", country: "US", isPickup: true }).amountCents).toBe(600);
  });
});

describe("checkout totals", () => {
  it("adds items, shipping and tax from the server's own settings", async () => {
    const s = settings({ tax: { enabled: true, label: "Sales tax", rateBasisPoints: 600, states: ["MD"], taxShipping: false } });
    const { rate, totals } = await computeTotals(s, priced(10000, 10), { country: "US", state: "MD" }, "zone:us");
    expect(rate.priceCents).toBe(800);
    expect(totals).toMatchObject({ subtotalCents: 10000, shippingCents: 800, taxCents: 600, totalCents: 11400 });
  });
  it("rejects a shipping option the server did not offer (stale or forged)", async () => {
    await expect(computeTotals(settings(), priced(10000, 10), { country: "US", state: "MD" }, "zone:made-up")).rejects.toThrow(ApiError);
    try {
      await computeTotals(settings(), priced(10000, 10), { country: "US", state: "MD" }, "zone:ca");
    } catch (e) {
      expect((e as ApiError).code).toBe("STALE_RATE");
    }
  });
  it("refuses to guess shipping for oversize parcels", async () => {
    try {
      await computeTotals(settings(), priced(10000, 900), { country: "US", state: "MD" }, "zone:us");
      expect.unreachable();
    } catch (e) {
      expect((e as ApiError).code).toBe("SHIPPING_UNAVAILABLE");
    }
  });
  it("needs an address unless it is store pickup", async () => {
    await expect(computeTotals(settings(), priced(10000, 10), null, "zone:us")).rejects.toThrow(ApiError);
    const s = settings({ shipping: { ...BASE_SETTINGS.shipping, pickup: { enabled: true, label: "Pickup" } } });
    expect((await computeTotals(s, priced(10000, 10), null, "pickup")).totals.shippingCents).toBe(0);
  });
});

describe("settings", () => {
  it("defaults are valid", () => expect(settingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true));
  it("stored values win over defaults, section by section", () => {
    const merged = mergeSettings(DEFAULT_SETTINGS as never, { tax: { enabled: true } });
    expect((merged.tax as { enabled: boolean; label: string }).enabled).toBe(true);
    expect((merged.tax as { label: string }).label).toBe("Sales tax");
  });
  it("rejects bad shipping setups", () => {
    const z = BASE_SETTINGS.shipping.zones;
    expect(shippingSchema.safeParse({ ...BASE_SETTINGS.shipping, zones: [z[0], z[0]] }).success).toBe(false); // duplicate id
    expect(shippingSchema.safeParse({ ...BASE_SETTINGS.shipping, zones: [{ ...z[0], brackets: [{ upToOunces: 50, priceCents: 1 }, { upToOunces: 10, priceCents: 2 }] }] }).success).toBe(false);
    expect(shippingSchema.safeParse({ ...BASE_SETTINGS.shipping, zones: [{ ...z[0], brackets: [{ upToOunces: 10, priceCents: 5.5 }] }] }).success).toBe(false);
  });
});

describe("checkout input", () => {
  const addr = { name: "A B", line1: "1 Main St", city: "Takoma Park", state: "md", postalCode: "20912", country: "us" };
  it("normalises and validates US addresses", () => {
    expect(addressSchema.parse(addr).country).toBe("US");
    expect(addressSchema.safeParse({ ...addr, postalCode: "ABCDE" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...addr, state: "Maryland" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...addr, country: "NG", state: "Lagos", postalCode: "100001" }).success).toBe(true);
  });
  it("rate lookups need only the destination", () => {
    expect(rateAddressSchema.safeParse({ country: "CA" }).success).toBe(true);
    expect(rateAddressSchema.safeParse({ country: "US" }).success).toBe(false);
  });
  it("requires accepting the terms and an address (unless pickup)", () => {
    const ok = { contact: { email: "A@B.co" }, shippingAddress: addr, shippingRateId: "zone:us", acceptedTerms: true };
    expect(checkoutOrderSchema.safeParse(ok).success).toBe(true);
    expect(checkoutOrderSchema.safeParse({ ...ok, acceptedTerms: false }).success).toBe(false);
    expect(checkoutOrderSchema.safeParse({ ...ok, shippingAddress: undefined }).success).toBe(false);
    expect(checkoutOrderSchema.safeParse({ ...ok, shippingAddress: undefined, shippingRateId: "pickup" }).success).toBe(true);
    expect(checkoutOrderSchema.safeParse({ ...ok, totalCents: 1 }).success).toBe(false); // the browser cannot send a total
  });
});

describe("Clover payment lines", () => {
  const order = {
    number: "MD-100245",
    email: "a@b.co",
    items: [
      { name: "Ankara #083", quantity: 2, unitPriceCents: 2500, lineTotalCents: 5000 },
      { name: "Lace", variantLabel: "Orange", quantity: 2.5, unitPriceCents: 1999, lineTotalCents: 4998, soldBy: "yard" },
    ],
    shippingLabel: "Standard shipping",
    shippingCents: 800,
    taxLabel: "Sales tax",
    taxCents: 600,
    discountCents: 0,
    totalCents: 5000 + 4998 + 800 + 600,
  };
  it("adds up exactly to the order total, with whole-number quantities", () => {
    const lines = buildLineItems(order);
    expect(lines.reduce((t, l) => t + l.price * l.unitQty, 0)).toBe(order.totalCents);
    expect(lines.every((l) => Number.isInteger(l.unitQty))).toBe(true);
    expect(lines.map((l) => l.name)).toContain("Sales tax");
  });
  it("refuses to send a total that does not match", () => {
    expect(() => buildLineItems({ ...order, totalCents: order.totalCents + 1 })).toThrow();
  });
});

describe("Clover webhook", () => {
  const secret = "whsec_test";
  const raw = JSON.stringify({ Type: "PAYMENT", Id: "PAY123", MerchantId: "M1", Data: "SESSION1", Status: "APPROVED" });
  const sign = (t: string, body: string, key = secret) => `t=${t},v1=${createHmac("sha256", key).update(`${t}.${body}`).digest("hex")}`;
  it("accepts a correct signature only", () => {
    expect(verifySignature(raw, sign("1700000000", raw), secret)).toBe(true);
    expect(verifySignature(raw + " ", sign("1700000000", raw), secret)).toBe(false); // body changed
    expect(verifySignature(raw, sign("1700000000", raw, "other"), secret)).toBe(false); // wrong secret
    expect(verifySignature(raw, null, secret)).toBe(false);
    expect(verifySignature(raw, "garbage", secret)).toBe(false);
    expect(verifySignature(raw, sign("1700000000", raw), "")).toBe(false);
  });
  it("reads the event whatever the key capitalisation", () => {
    expect(parseWebhook(raw)).toEqual({ type: "PAYMENT", status: "APPROVED", sessionId: "SESSION1", paymentId: "PAY123", merchantId: "M1" });
    expect(parseWebhook(raw.toLowerCase().replace("approved", "APPROVED"))?.sessionId).toBe("session1");
    expect(parseWebhook("not json")).toBeNull();
    expect(parseWebhook("{}")).toBeNull();
  });
});

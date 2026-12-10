import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, paymentsSchema, publicSettings, settingsSchema, storeSchema } from "../src/lib/settings";
import { computeTax } from "../src/lib/tax";
import { ratesFor } from "../src/lib/shipping";
import { alertEmails } from "../src/lib/notifications";
import { orderAwaitingZelle } from "../src/lib/email/zelle-templates";

describe("starting values from the client's answers", () => {
  const s = DEFAULT_SETTINGS;
  it("are valid", () => expect(settingsSchema.safeParse(s).success).toBe(true));
  it("charge 6% Maryland tax and nothing elsewhere", () => {
    const o = { country: "US", itemsCents: 10000, shippingCents: 800, isPickup: false, storeState: "MD" };
    expect(computeTax(s.tax, { ...o, state: "MD" }).amountCents).toBe(600);
    expect(computeTax(s.tax, { ...o, state: "VA" }).amountCents).toBe(0);
    expect(computeTax(s.tax, { ...o, state: "", isPickup: true }).amountCents).toBe(600);
  });
  it("give free US shipping from $300", () => {
    const flat = (cents: number) => ratesFor(s.shipping, "US", 16, cents).rates[0]!;
    expect(flat(29999).free).toBe(false);
    expect(flat(30000)).toMatchObject({ free: true, priceCents: 0 });
    expect(ratesFor(s.shipping, "CA", 16, 50000).rates[0]!.free).toBe(false);
  });
  it("ship from 20912 with live prices switched on in the settings", () => {
    expect(s.shipping.live).toMatchObject({ enabled: true, originPostalCode: "20912" });
  });
  it("use the client's opening hours, 48 hour cancellation and English only", () => {
    expect(s.booking.hours.find((h) => h.day === 1)).toEqual({ day: 1, open: "10:00", close: "18:00" });
    expect(s.booking.hours.find((h) => h.day === 6)).toEqual({ day: 6, open: "10:00", close: "17:00" });
    expect(s.booking.hours.find((h) => h.day === 0)).toEqual({ day: 0, open: null, close: null });
    expect(s.booking.cancelHoursBefore).toBe(48);
    expect(s.booking.closedDates).toContain("2026-12-25");
    expect(s.languages).toEqual(["en"]);
  });
  it("show the official phone and WhatsApp numbers", () => {
    expect(s.store.phones).toEqual(["+12024138520"]);
    expect(s.store.whatsapp).toBe("+12409409615");
  });
  it("start with Zelle and PayPal off, and tell the public site only whether they are on", () => {
    expect(s.payments.zelle.enabled).toBe(false);
    expect(publicSettings(s).payments).toEqual({ zelle: false, paypal: false });
  });
});

describe("alert contacts and Zelle settings", () => {
  it("send alerts to the main email and the extras, once each", () => {
    expect(alertEmails({ notificationEmail: "a@x.co", alertEmails: ["b@x.co", "a@x.co", " "] })).toEqual(["a@x.co", "b@x.co"]);
    expect(alertEmails({ notificationEmail: "", alertEmails: [] })).toEqual([]);
  });
  it("old saved store settings without the new lists still load", () => {
    const { alertEmails: _a, alertPhones: _p, ...old } = DEFAULT_SETTINGS.store;
    const parsed = storeSchema.safeParse(old);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.alertEmails).toEqual([]);
  });
  it("limits the number of extra contacts", () => {
    expect(storeSchema.safeParse({ ...DEFAULT_SETTINGS.store, alertEmails: Array(6).fill("a@x.co") }).success).toBe(false);
  });
  it("checks the Zelle hold time", () => {
    const z = DEFAULT_SETTINGS.payments.zelle;
    expect(paymentsSchema.safeParse({ zelle: { ...z, holdHours: 0 } }).success).toBe(false);
    expect(paymentsSchema.safeParse({ zelle: { ...z, holdHours: 48 } }).success).toBe(true);
  });
  it("Zelle email shows the amount, the order number as the note, and escapes text", () => {
    const order = { number: "MD-1", contact: { email: "a@b.co" }, totals: { totalCents: 6288 } } as never;
    const m = orderAwaitingZelle(order, { name: "S", email: "", phones: [], whatsapp: "" }, { recipient: "<i>pay@x.co</i>", instructions: "Hi" }, "https://x.test", 48);
    expect(m.text).toContain("$62.88");
    expect(m.text).toContain("MD-1");
    expect(m.html).not.toContain("<i>pay");
  });
});

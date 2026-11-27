import { describe, expect, it } from "vitest";
import { normalizePhone } from "../../src/lib/phone";
import { smsText, whatsappVariables } from "../../src/lib/messaging/templates";
import { makeUnsubscribeToken, readUnsubscribeToken } from "../../src/lib/unsubscribe";
import { reminderDue } from "../../src/lib/abandoned-carts";
import { abandonedCartMessage } from "../../src/lib/email/cart-template";
import { checkoutOrderSchema } from "../../src/lib/checkout";
import { abandonedCartSchema, DEFAULT_SETTINGS } from "../../src/lib/settings";
import { bookingCreate } from "../../src/lib/booking-schemas";

const H = 3600000;
const cfg = { ...DEFAULT_SETTINGS.abandonedCart, enabled: true };
const now = new Date("2026-12-10T12:00:00Z");
const ago = (h: number) => new Date(now.getTime() - h * H);

describe("phone numbers", () => {
  it("normalises US numbers and keeps international ones", () => {
    expect(normalizePhone("(301) 555-0100")).toBe("+13015550100");
    expect(normalizePhone("1 301 555 0100")).toBe("+13015550100");
    expect(normalizePhone("+234 803 123 4567")).toBe("+2348031234567");
    expect(normalizePhone("00234 803 123 4567")).toBe("+2348031234567");
  });
  it("rejects things that cannot be numbers", () => {
    for (const bad of ["", "abc", "12345", "0301 555 0100", "+0123456789", "555-0100"]) expect(normalizePhone(bad)).toBeNull();
  });
});

describe("text messages", () => {
  const d = { shop: "McDoris", number: "MD-100001", total: "$45.00", link: "https://x.test/t", carrier: "USPS", tracking: "9400", service: "Alterations", when: "Thu 9:00 AM" };
  it("writes English and Spanish SMS", () => {
    expect(smsText("order_confirmed", "en", d)).toContain("MD-100001");
    expect(smsText("order_confirmed", "es", d)).toMatch(/pedido/);
    expect(smsText("booking_reminder", "es", d)).toMatch(/Recordatorio/);
  });
  it("keeps visitor text on one line", () => {
    expect(smsText("booking_confirmed", "en", { ...d, service: "A\r\nB" })).not.toMatch(/[\r\n]/);
  });
  it("numbers the WhatsApp variables per event", () => {
    expect(whatsappVariables("order_confirmed", d)).toEqual({ "1": "MD-100001", "2": "$45.00", "3": "https://x.test/t" });
    expect(whatsappVariables("order_shipped", d)["2"]).toBe("USPS 9400");
    expect(whatsappVariables("booking_confirmed", d)).toEqual({ "1": "Alterations", "2": "Thu 9:00 AM", "3": "MD-100001" });
    expect(Object.keys(whatsappVariables("booking_reminder", d))).toEqual(["1", "2"]);
  });
});

describe("opt-in forms", () => {
  const order = { contact: { email: "a@b.com" }, shippingAddress: null, shippingRateId: "pickup", acceptedTerms: true as const };
  it("text updates need a valid phone number", () => {
    expect(checkoutOrderSchema.safeParse({ ...order, smsOptIn: true }).success).toBe(false);
    expect(checkoutOrderSchema.safeParse({ ...order, contact: { email: "a@b.com", phone: "301 555 0100" }, smsOptIn: true }).success).toBe(true);
    expect(checkoutOrderSchema.safeParse({ ...order }).success).toBe(true);
  });
  it("bookings too", () => {
    const b = { serviceSlug: "alterations", start: "2026-12-10T14:00:00Z", customer: { name: "A", email: "a@b.com", phone: "123-4567" }, acceptedTerms: true };
    expect(bookingCreate.safeParse({ ...b, whatsappOptIn: true }).success).toBe(false);
    expect(bookingCreate.safeParse({ ...b, whatsappOptIn: true, customer: { ...b.customer, phone: "301 555 0100" } }).success).toBe(true);
  });
});

describe("unsubscribe links", () => {
  const secret = "s".repeat(40);
  it("round-trips and cannot be forged", () => {
    const t = makeUnsubscribeToken("Ana@Example.com", secret);
    expect(readUnsubscribeToken(t, secret)).toBe("ana@example.com");
    expect(readUnsubscribeToken(t, "x".repeat(40))).toBeNull();
    const [enc, sig] = t.split(".");
    const other = Buffer.from("victim@example.com").toString("base64url");
    expect(readUnsubscribeToken(`${other}.${sig}`, secret)).toBeNull();
    expect(readUnsubscribeToken(`${enc}.`, secret)).toBeNull();
    expect(readUnsubscribeToken("garbage", secret)).toBeNull();
    expect(readUnsubscribeToken(`${t}.extra`, secret)).toBeNull();
  });
});

describe("cart reminder timing", () => {
  it("waits for the delay, then sends once", () => {
    expect(reminderDue({ updatedAt: ago(2) }, cfg, now)).toBe(false);
    expect(reminderDue({ updatedAt: ago(3) }, cfg, now)).toBe(true);
    expect(reminderDue({ updatedAt: ago(5), reminders: { count: 1, lastSentAt: ago(2) } }, cfg, now)).toBe(false); // max 1
  });
  it("second reminder only after the second delay", () => {
    const two = { ...cfg, maxReminders: 2 };
    expect(reminderDue({ updatedAt: ago(30), reminders: { count: 1, lastSentAt: ago(10) } }, two, now)).toBe(false);
    expect(reminderDue({ updatedAt: ago(80), reminders: { count: 1, lastSentAt: ago(49) } }, two, now)).toBe(true);
  });
  it("ignores carts idle for over a week", () => expect(reminderDue({ updatedAt: ago(24 * 8) }, cfg, now)).toBe(false));
  it("settings limits", () => {
    expect(abandonedCartSchema.safeParse({ ...cfg, maxReminders: 3 }).success).toBe(false);
    expect(abandonedCartSchema.safeParse({ ...cfg, couponCode: "come back" }).success).toBe(true);
    expect(abandonedCartSchema.parse({ ...cfg, couponCode: "back10" }).couponCode).toBe("BACK10");
  });
});

describe("cart reminder email", () => {
  const shop = { name: "McDoris", email: "", phones: [], whatsapp: "" };
  it("has an unsubscribe link, escapes names and shows the code", () => {
    const m = abandonedCartMessage(shop, "en", { name: "<b>Ana</b>", lines: [{ name: "<i>Ankara</i>", quantity: 2, total: "$40.00" }], subtotal: "$40.00", cartUrl: "https://x.test/cart", unsubscribeUrl: "https://x.test/unsubscribe?token=t", couponCode: "BACK10" });
    expect(m.html).not.toContain("<b>Ana</b>");
    expect(m.html).not.toContain("<i>Ankara</i>");
    expect(m.html).toContain("unsubscribe?token=t");
    expect(m.html).toContain("BACK10");
    expect(abandonedCartMessage(shop, "es", { lines: [], subtotal: "$0.00", cartUrl: "u", unsubscribeUrl: "v" }).subject).toMatch(/carrito/);
  });
});

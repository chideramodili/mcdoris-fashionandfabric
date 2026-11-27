import { describe, expect, it } from "vitest";
import { addDays, dayOfWeek, isDateString, localParts, tzOffsetMinutes, zonedToUtc } from "../../src/lib/time";
import { cellStarts, slotsForDate, type SlotRules } from "../../src/lib/slots";
import { canCustomerCancel, rulesFrom } from "../../src/lib/bookings";
import { bookingCreate, serviceCreate, serviceUpdate, staffBookingUpdate } from "../../src/lib/booking-schemas";
import { bookingSchema, DEFAULT_SETTINGS } from "../../src/lib/settings";
import { customerBookingMessage } from "../../src/lib/email/booking-templates";

const TZ = "America/New_York";
const rules: SlotRules = { ...rulesFrom(DEFAULT_SETTINGS.booking), leadHours: 0 };
const svc = { durationMinutes: 60, bufferMinutes: 0, capacity: 1 };
const now = new Date("2026-12-01T12:00:00Z");
const MIN = 60000;

describe("shop time (daylight saving)", () => {
  it("knows New York's offset in winter and summer", () => {
    expect(tzOffsetMinutes(new Date("2026-12-10T12:00:00Z"), TZ)).toBe(-300);
    expect(tzOffsetMinutes(new Date("2026-07-10T12:00:00Z"), TZ)).toBe(-240);
  });
  it("converts shop-local time to UTC both ways", () => {
    expect(zonedToUtc("2026-12-10", "09:00", TZ).toISOString()).toBe("2026-12-10T14:00:00.000Z");
    expect(zonedToUtc("2026-07-10", "09:00", TZ).toISOString()).toBe("2026-07-10T13:00:00.000Z");
    expect(localParts(new Date("2026-12-10T14:00:00Z"), TZ)).toEqual({ date: "2026-12-10", time: "09:00" });
  });
  it("handles the day the clocks change (2027-03-14)", () => {
    expect(zonedToUtc("2027-03-14", "09:00", TZ).toISOString()).toBe("2027-03-14T13:00:00.000Z");
    expect(zonedToUtc("2027-03-13", "09:00", TZ).toISOString()).toBe("2027-03-13T14:00:00.000Z");
  });
  it("date helpers", () => {
    expect(isDateString("2026-02-30")).toBe(false);
    expect(isDateString("2026-12-10")).toBe(true);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayOfWeek("2026-12-10")).toBe(4); // Thursday
  });
});

describe("slot generation", () => {
  it("lists every half hour inside opening hours that fits the service", () => {
    const s = slotsForDate("2026-12-10", rules, svc, [], now); // Thursday 09:00-18:00, 60 min service
    expect(s).toHaveLength(17); // 09:00 ... 17:00 start
    expect(s[0]!.start.toISOString()).toBe("2026-12-10T14:00:00.000Z");
    expect(s.at(-1)!.end.toISOString()).toBe("2026-12-10T23:00:00.000Z");
  });
  it("offers nothing on closed days, closed dates, past days or beyond the booking window", () => {
    expect(slotsForDate("2026-12-13", rules, svc, [], now)).toHaveLength(0); // Sunday
    expect(slotsForDate("2026-12-10", { ...rules, closedDates: ["2026-12-10"] }, svc, [], now)).toHaveLength(0);
    expect(slotsForDate("2026-11-30", rules, svc, [], now)).toHaveLength(0);
    expect(slotsForDate("2027-03-10", rules, svc, [], now)).toHaveLength(0); // > 60 days ahead
  });
  it("respects the notice period", () => {
    const r = { ...rules, leadHours: 12 };
    const n = new Date("2026-12-10T05:00:00Z"); // midnight local
    const s = slotsForDate("2026-12-10", r, svc, [], n);
    expect(localParts(s[0]!.start, TZ).time).toBe("12:00"); // 00:00 + 12 hours
    expect(slotsForDate("2026-12-10", r, svc, [], new Date("2026-12-10T13:00:00Z"))).toHaveLength(0); // 08:00 + 12h is after closing
  });
  it("removes slots that overlap an existing booking and keeps the buffer free", () => {
    const start = zonedToUtc("2026-12-10", "10:00", TZ);
    const busy = [{ start, lockEnd: new Date(start.getTime() + 60 * MIN) }];
    const times = slotsForDate("2026-12-10", rules, svc, busy, now).map((s) => localParts(s.start, TZ).time);
    expect(times).not.toContain("09:30");
    expect(times).not.toContain("10:00");
    expect(times).not.toContain("10:30");
    expect(times).toContain("09:00");
    expect(times).toContain("11:00");
    const buf = slotsForDate("2026-12-10", rules, { ...svc, bufferMinutes: 30 }, busy, now).map((s) => localParts(s.start, TZ).time);
    expect(buf).not.toContain("08:30");
    expect(buf).not.toContain("09:00"); // 09:00-10:00 + 30 min buffer runs into the 10:00 booking
  });
  it("allows overlapping bookings up to the service capacity", () => {
    const start = zonedToUtc("2026-12-10", "10:00", TZ);
    const busy = [{ start, lockEnd: new Date(start.getTime() + 60 * MIN) }];
    const times = slotsForDate("2026-12-10", rules, { ...svc, capacity: 2 }, busy, now).map((s) => localParts(s.start, TZ).time);
    expect(times).toContain("10:00");
  });
  it("stores 5-minute lock cells", () => {
    const s = new Date("2026-12-10T14:00:00Z");
    expect(cellStarts(s, new Date(s.getTime() + 30 * MIN))).toHaveLength(6);
  });
});

describe("cancellation window", () => {
  const settings = DEFAULT_SETTINGS.booking; // 24 hours
  it("allows cancelling a day or more ahead only", () => {
    const n = new Date("2026-12-10T12:00:00Z");
    expect(canCustomerCancel({ status: "confirmed", start: new Date("2026-12-11T13:00:00Z") }, settings, n)).toBe(true);
    expect(canCustomerCancel({ status: "confirmed", start: new Date("2026-12-11T11:00:00Z") }, settings, n)).toBe(false);
    expect(canCustomerCancel({ status: "cancelled", start: new Date("2026-12-20T11:00:00Z") }, settings, n)).toBe(false);
  });
});

describe("booking schemas", () => {
  const ok = { serviceSlug: "alterations", start: "2026-12-10T14:00:00Z", customer: { name: "A B", email: "A@B.com", phone: "301 555 0100" }, acceptedTerms: true };
  it("normalises and validates a booking request", () => {
    expect(bookingCreate.parse(ok).customer.email).toBe("a@b.com");
    expect(bookingCreate.safeParse({ ...ok, start: "tomorrow" }).success).toBe(false);
    expect(bookingCreate.safeParse({ ...ok, acceptedTerms: false }).success).toBe(false);
    expect(bookingCreate.safeParse({ ...ok, customer: { ...ok.customer, phone: "abc" } }).success).toBe(false);
    expect(bookingCreate.safeParse({ ...ok, status: "confirmed" }).success).toBe(false); // customers cannot set status
  });
  it("service durations must be multiples of 5; slug cannot change", () => {
    expect(serviceCreate.safeParse({ slug: "x", name: { en: "X" }, durationMinutes: 33 }).success).toBe(false);
    expect(serviceCreate.safeParse({ slug: "x", name: { en: "X" }, durationMinutes: 30 }).success).toBe(true);
    expect(serviceUpdate.safeParse({ slug: "y" }).success).toBe(false);
    expect(serviceUpdate.safeParse({ priceCents: null }).success).toBe(true);
  });
  it("staff cannot move a booking back to pending", () => {
    expect(staffBookingUpdate.safeParse({ status: "pending" }).success).toBe(false);
  });
  it("opening hours must be consistent", () => {
    const b = DEFAULT_SETTINGS.booking;
    expect(bookingSchema.safeParse(b).success).toBe(true);
    expect(bookingSchema.safeParse({ ...b, hours: [{ day: 1, open: "18:00", close: "09:00" }] }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...b, hours: [{ day: 1, open: "09:00", close: null }] }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...b, timezone: "Mars/Base" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...b, slotMinutes: 7 }).success).toBe(false);
  });
});

describe("booking emails", () => {
  const shop = { name: "McDoris", email: "", phones: [], whatsapp: "" };
  const b = { number: "BK-100001", serviceName: "<b>Head</b> Tying", start: new Date("2026-12-10T14:00:00Z"), customerName: "Ana", status: "confirmed" as const };
  it("shows the shop-local time and escapes text", () => {
    const m = customerBookingMessage("confirmed", b, shop, "en", TZ, "https://x.test/m?number=BK-100001&token=t", 24);
    expect(m.html).toContain("9:00");
    expect(m.html).not.toContain("<b>Head</b>");
    expect(m.html).toContain("token=t");
  });
  it("Spanish and cancelled variants have no manage button when cancelled", () => {
    const m = customerBookingMessage("cancelled", { ...b, status: "cancelled" }, shop, "es", TZ, "https://x.test/m", 24);
    expect(m.subject).toMatch(/cancelada/i);
    expect(m.html).not.toContain("https://x.test/m");
  });
});

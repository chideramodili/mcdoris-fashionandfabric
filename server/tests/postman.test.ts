import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { addressCreate } from "../../src/lib/account-schemas";
import { categoryCreate, productCreate } from "../../src/lib/admin-schemas";
import { bookingCreate } from "../../src/lib/booking-schemas";
import { checkoutOrderSchema } from "../../src/lib/checkout";
import { contentCreate, kindSchemas } from "../../src/lib/content";
import { couponCreate } from "../../src/lib/coupon-schemas";
import { loyaltySchema } from "../../src/lib/settings";

type Item = { name: string; item?: Item[]; request?: { method: string; url: { path: string[] }; body?: { raw: string }; header: { key: string; value: string }[] }; event?: { listen: string; script: { exec: string[] } }[] };
const col = JSON.parse(readFileSync("docs/postman/McDoris-backend.postman_collection.json", "utf8")) as { item: Item[]; variable: { key: string }[]; event: { script: { exec: string[] } }[] };

const flat: Item[] = [];
const walk = (items: Item[]) => items.forEach((i) => (i.item ? walk(i.item) : flat.push(i)));
walk(col.item);

const DUMMY: Record<string, string> = { productId: "507f1f77bcf86cd799439011", categoryId: "507f1f77bcf86cd799439012", slotStart: "2026-12-12T15:00:00Z", rateId: "zone:us", runId: "123", couponCode: "TEST123456", customerEmail: "a+1@example.com", serviceSlug: "alterations", productSlug: "p", orderNumber: "MD-100001" };
const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => DUMMY[k] ?? "x");
const expects = (i: Item) => (i.event ?? []).filter((e) => e.listen === "test").map((e) => e.script.exec.join("\n")).join("\n");
const bodyOf = (i: Item) => JSON.parse(fill(i.request!.body!.raw));
const pathOf = (i: Item) => "/" + i.request!.url.path.join("/");

describe("Postman collection", () => {
  it("has a reasonable size and every request has a check", () => {
    expect(flat.length).toBeGreaterThan(60);
    for (const i of flat) expect(expects(i), i.name).toContain("pm.test");
  });

  it("only uses variables it defines", () => {
    const defined = new Set(col.variable.map((v) => v.key));
    const text = JSON.stringify(flat.map((i) => [i.request, i.name]));
    for (const m of text.matchAll(/\{\{(\w+)\}\}/g)) expect(defined.has(m[1]!), `variable ${m[1]}`).toBe(true);
    // variables written by test scripts are also declared, so exports stay readable
    const written = [...flat.map(expects).join("\n").matchAll(/collectionVariables\.set\('(\w+)'/g)].map((m) => m[1]!);
    for (const w of written) expect(defined.has(w), `set but undeclared: ${w}`).toBe(true);
  });

  it("every write request gets the CSRF header from the collection script", () => {
    const script = col.event[0]!.script.exec.join("\n");
    expect(script).toContain("X-CSRF-Token");
    expect(script).toContain("/auth/csrf");
  });

  it("request bodies satisfy the real validation rules", () => {
    const checks: [RegExp, z.ZodType][] = [
      [/^\/admin\/categories$/, categoryCreate],
      [/^\/admin\/products$/, productCreate],
      [/^\/admin\/coupons$/, couponCreate],
      [/^\/checkout\/orders$/, checkoutOrderSchema],
      [/^\/bookings$/, bookingCreate],
      [/^\/account\/addresses$/, addressCreate],
    ];
    let checked = 0;
    for (const i of flat) {
      if (i.request?.method !== "POST" || !i.request.body) continue;
      const expectsFail = /status\((422|403)\)|CSRF_FAILED|SLOT_TAKEN/.test(expects(i)) && !/status\(201\)/.test(expects(i));
      for (const [re, schema] of checks) {
        if (!re.test(pathOf(i))) continue;
        const r = schema.safeParse(bodyOf(i));
        if (/SLOT_TAKEN/.test(expects(i))) expect(r.success, i.name).toBe(true); // valid request, refused for another reason
        else if (/status\(422\)/.test(expects(i))) expect(r.success, `${i.name} should be invalid`).toBe(false);
        else if (!expectsFail) expect(r.success, `${i.name}: ${r.success ? "" : JSON.stringify(r.error.issues)}`).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(8);
  });

  it("content bodies match their kind", () => {
    for (const i of flat) {
      const m = /^\/admin\/content\/(faq|job|page)$/.exec(pathOf(i));
      if (!m || i.request?.method !== "POST") continue;
      const b = bodyOf(i);
      const shell = contentCreate.safeParse(b);
      expect(shell.success, i.name).toBe(true);
      const data = kindSchemas[m[1] as "faq" | "job" | "page"].safeParse(b.data);
      if (/status\(422\)/.test(expects(i))) expect(data.success, i.name).toBe(false);
      else expect(data.success, `${i.name}: ${data.success ? "" : JSON.stringify(data.error.issues)}`).toBe(true);
    }
  });

  it("settings and tamper requests are what they claim", () => {
    const loyalty = flat.find((i) => i.name === "Switch loyalty points on")!;
    expect(loyaltySchema.safeParse(bodyOf(loyalty).loyalty).success).toBe(true);
    const tamper = flat.find((i) => i.name === "Order with a made-up total")!;
    expect(checkoutOrderSchema.safeParse(bodyOf(tamper)).success).toBe(false);
  });
});

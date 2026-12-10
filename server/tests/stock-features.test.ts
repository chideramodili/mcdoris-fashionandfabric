import { describe, expect, it } from "vitest";
import { stockLevelOf } from "../src/lib/stock-alerts";
import { remainingHolds } from "../src/lib/order-restock";
import { stockAlertMessage } from "../src/lib/email/stock-alert-template";
import { productUpdate } from "../src/lib/admin-schemas";

const base = { trackStock: true, stockMode: "ready_stock" as const, stock: 50, reservedStock: 0, lowStockThreshold: 5 };

describe("stock level for alerts", () => {
  it("is ok, low or out by what is really left (held items count as gone)", () => {
    expect(stockLevelOf(base)).toBe("ok");
    expect(stockLevelOf({ ...base, stock: 5 })).toBe("low");
    expect(stockLevelOf({ ...base, stock: 10, reservedStock: 6 })).toBe("low");
    expect(stockLevelOf({ ...base, stock: 3, reservedStock: 3 })).toBe("out");
    expect(stockLevelOf({ ...base, stock: 0 })).toBe("out");
  });
  it("ignores products that do not count stock or are made to order", () => {
    expect(stockLevelOf({ ...base, stock: 0, trackStock: false })).toBe("ok");
    expect(stockLevelOf({ ...base, stock: 0, stockMode: "made_to_order" })).toBe("ok");
    expect(stockLevelOf({ ...base, stock: 0, stockMode: "preorder" })).toBe("ok");
  });
  it("for sizes/colours only raises out when every one is gone", () => {
    expect(stockLevelOf({ ...base, variants: [{ stock: 0 }, { stock: 2 }] })).toBe("ok");
    expect(stockLevelOf({ ...base, variants: [{ stock: 0 }, { stock: 0 }] })).toBe("out");
  });
});

describe("remaining goods that can be put back", () => {
  const holds = [
    { product: "a".repeat(24) as never, quantity: 8 },
    { product: "b".repeat(24) as never, variantId: "c".repeat(24) as never, quantity: 2 },
  ];
  it("is everything when nothing came back yet", () => {
    expect(remainingHolds({ reservation: { holds } }).map((r) => r.quantity)).toEqual([8, 2]);
  });
  it("subtracts what was already put back, including part yards", () => {
    const r = remainingHolds({ reservation: { holds }, restocked: [{ product: "a".repeat(24) as never, quantity: 3 }, { product: "a".repeat(24) as never, quantity: 0.5 }] });
    expect(r[0]!.quantity).toBe(4.5);
    expect(r[1]!.variantId).toBe("c".repeat(24));
  });
  it("never goes below zero", () => {
    const r = remainingHolds({ reservation: { holds }, restocked: [{ product: "a".repeat(24) as never, quantity: 9 }] });
    expect(r[0]!.quantity).toBe(0);
  });
});

describe("stock alert email", () => {
  const shop = { name: "McDoris", email: "a@b.co", phones: [], whatsapp: "" };
  it("says sold out or running low, with the item number", () => {
    const out = stockAlertMessage({ id: "1", name: "MIKA White", code: "110", level: "out", left: 0, unit: "yard" }, shop, "https://x.test");
    expect(out.subject).toBe("Sold out: MIKA White (110)");
    const low = stockAlertMessage({ id: "1", name: "<b>Hack</b>", level: "low", left: 4, unit: "yard" }, shop, "https://x.test");
    expect(low.subject).toContain("Running low");
    expect(low.html).not.toContain("<b>Hack</b>");
    expect(low.text).toContain("about 4 yard");
  });
});

describe("product code and many colours", () => {
  it("accepts a code, allows clearing it, rejects an empty one", () => {
    expect(productUpdate.safeParse({ code: "7385" }).success).toBe(true);
    expect(productUpdate.safeParse({ code: null }).success).toBe(true);
    expect(productUpdate.safeParse({ code: "" }).success).toBe(false);
  });
  it("allows up to 100 values for one option", () => {
    const values = Array.from({ length: 100 }, (_, i) => `Colour ${i}`);
    expect(productUpdate.safeParse({ options: [{ name: "Colour", values }] }).success).toBe(true);
    expect(productUpdate.safeParse({ options: [{ name: "Colour", values: [...values, "x"] }] }).success).toBe(false);
  });
});

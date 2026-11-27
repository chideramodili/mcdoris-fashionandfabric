import { describe, expect, it } from "vitest";
import { availableFor, checkQuantity, roundQty, unitPriceCents } from "../../src/lib/pricing";

describe("cart pricing", () => {
  it("uses the variant price, then the discount", () => {
    expect(unitPriceCents({ priceCents: 2500 })).toBe(2500);
    expect(unitPriceCents({ priceCents: 2500 }, { priceCents: 3000 })).toBe(3000);
    expect(unitPriceCents({ priceCents: 2500 }, { priceCents: null })).toBe(2500);
    expect(unitPriceCents({ priceCents: 10000, discountPercent: 10 }, { priceCents: 20000 })).toBe(18000);
  });
});

describe("quantity rules", () => {
  it("enforces minimum and step", () => {
    expect(checkQuantity(1, 1, 1)).toBeNull();
    expect(checkQuantity(0, 1, 1)).not.toBeNull();
    expect(checkQuantity(-2, 1, 1)).not.toBeNull();
    expect(checkQuantity(1.5, 1, 1)).not.toBeNull();
    expect(checkQuantity(6, 6, 1)).toBeNull(); // yards with a 6-yard minimum
    expect(checkQuantity(5, 6, 1)).not.toBeNull();
    expect(checkQuantity(2.5, 1, 0.5)).toBeNull(); // half-yards
    expect(checkQuantity(2.3, 1, 0.5)).not.toBeNull();
    expect(checkQuantity(Number.NaN, 1, 1)).not.toBeNull();
  });
  it("rounds away floating point noise", () => expect(roundQty(0.1 + 0.2)).toBe(0.3));
});

describe("stock available to buy", () => {
  const base = { stockMode: "ready_stock" as const, trackStock: true, stock: 10, reservedStock: 3 };
  it("subtracts reserved stock", () => expect(availableFor(base)).toBe(7));
  it("never goes negative", () => expect(availableFor({ ...base, stock: 1, reservedStock: 5 })).toBe(0));
  it("has no limit for preorder, made to order or untracked", () => {
    expect(availableFor({ ...base, stockMode: "preorder" })).toBeNull();
    expect(availableFor({ ...base, stockMode: "made_to_order" })).toBeNull();
    expect(availableFor({ ...base, trackStock: false })).toBeNull();
  });
  it("uses the chosen variant's stock", () => {
    const p = { ...base, variants: [{ _id: "v1", stock: 4 }, { _id: "v2", stock: 0 }] };
    expect(availableFor(p, "v1")).toBe(4);
    expect(availableFor(p, "v2")).toBe(0);
    expect(availableFor(p, "nope")).toBe(0);
    expect(availableFor(p, null)).toBe(0);
  });
});

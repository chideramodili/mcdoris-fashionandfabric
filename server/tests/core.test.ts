import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../src/lib/password";
import { applyDiscount, assertCents, formatUSD, lineTotal, parseDollars, percentOf } from "../../src/lib/money";
import { parseEnv } from "../../src/lib/env";
import { safeEqual } from "../../src/lib/csrf";
import { loginSchema } from "../../src/lib/auth-flow";

describe("password hashing", () => {
  it("verifies the right password and rejects wrong ones", async () => {
    const h = await hashPassword("correct horse battery staple");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery staple", h)).toBe(true);
    expect(await verifyPassword("wrong password", h)).toBe(false);
  });
  it("uses a fresh salt every time", async () => {
    expect(await hashPassword("same-password-1")).not.toBe(await hashPassword("same-password-1"));
  });
  it("rejects malformed stored hashes", async () => {
    expect(await verifyPassword("x", "not-a-hash")).toBe(false);
  });
});

describe("money (integer cents)", () => {
  it("parses dollars to cents exactly", () => {
    expect(parseDollars("25")).toBe(2500);
    expect(parseDollars("$1,250.5")).toBe(125050);
    expect(parseDollars("0.07")).toBe(7);
    expect(parseDollars("abc")).toBeNull();
    expect(parseDollars("1.234")).toBeNull();
    expect(parseDollars("-5")).toBeNull();
  });
  it("formats USD", () => expect(formatUSD(2500)).toBe("$25.00"));
  it("rounds percentages half up to the cent", () => {
    expect(percentOf(999, 10)).toBe(100); // 99.9 -> 100
    expect(applyDiscount(2500, 10)).toBe(2250);
    expect(percentOf(2500, 0)).toBe(0);
    expect(percentOf(2500, 100)).toBe(2500);
  });
  it("computes fractional-yard line totals", () => expect(lineTotal(4500, 2.5)).toBe(11250));
  it("rejects bad cents", () => {
    expect(() => assertCents(10.5)).toThrow();
    expect(() => assertCents(-1)).toThrow();
  });
});

describe("environment validation", () => {
  const ok = { MONGODB_URI: "mongodb://x/y", SESSION_SECRET: "a".repeat(32), APP_URL: "https://mcdorisfashion.com" };
  it("accepts a valid config", () => expect(parseEnv(ok).success).toBe(true));
  it("rejects a short session secret", () => expect(parseEnv({ ...ok, SESSION_SECRET: "short" }).success).toBe(false));
  it("rejects a missing database URI", () => expect(parseEnv({ ...ok, MONGODB_URI: undefined }).success).toBe(false));
});

describe("csrf compare", () => {
  it("matches only identical tokens", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("login input", () => {
  it("normalises email and rejects junk", () => {
    expect(loginSchema.parse({ email: "  Test@Example.COM ", password: "x" }).email).toBe("test@example.com");
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});

import { availabilityOf, buildTree, categoryPath, descendantIds, effectivePrice, pick, slugify } from "../../src/lib/catalogue";
import { can } from "../../src/lib/permissions";
import { productCreate, productUpdate } from "../../src/lib/admin-schemas";

describe("catalogue logic", () => {
  const stock = { stockMode: "ready_stock" as const, trackStock: true, reservedStock: 0, lowStockThreshold: 3 };
  it("computes availability", () => {
    expect(availabilityOf({ ...stock, stock: 0 })).toBe("out_of_stock");
    expect(availabilityOf({ ...stock, stock: 3 })).toBe("low_stock");
    expect(availabilityOf({ ...stock, stock: 4, reservedStock: 2 })).toBe("low_stock");
    expect(availabilityOf({ ...stock, stock: 10 })).toBe("in_stock");
    expect(availabilityOf({ ...stock, stock: 0, trackStock: false })).toBe("in_stock");
    expect(availabilityOf({ ...stock, stock: 0, stockMode: "preorder" })).toBe("preorder");
    expect(availabilityOf({ ...stock, stock: 0, stockMode: "made_to_order" })).toBe("made_to_order");
    expect(availabilityOf({ ...stock, stock: 0, variants: [{ stock: 0 }, { stock: 9 }] })).toBe("in_stock");
  });
  it("applies discounts server-side", () => {
    expect(effectivePrice({ priceCents: 10000, discountPercent: 10 })).toEqual({ priceCents: 9000, compareAtPriceCents: 10000, discountPercent: 10 });
    expect(effectivePrice({ priceCents: 8000, compareAtPriceCents: 10000 })).toEqual({ priceCents: 8000, compareAtPriceCents: 10000, discountPercent: 20 });
    expect(effectivePrice({ priceCents: 5000 })).toEqual({ priceCents: 5000, compareAtPriceCents: null, discountPercent: null });
  });
  it("falls back to English when Spanish is missing", () => {
    expect(pick({ en: "Lace", es: "Encaje" }, "es")).toBe("Encaje");
    expect(pick({ en: "Lace" }, "es")).toBe("Lace");
    expect(pick(undefined, "en")).toBe("");
  });
  it("makes clean slugs", () => {
    expect(slugify("African Ankara Wax Print #083")).toBe("african-ankara-wax-print-083");
    expect(slugify("Shoes & Bags")).toBe("shoes-and-bags");
    expect(slugify("  Encaje Francés ")).toBe("encaje-frances");
  });
  const rows = [
    { _id: "a", slug: "lace", name: { en: "Lace" }, parent: null },
    { _id: "b", slug: "george-lace", name: { en: "George Lace" }, parent: "a" },
    { _id: "c", slug: "cord-lace", name: { en: "Cord Lace" }, parent: "a" },
    { _id: "d", slug: "jewelry", name: { en: "Jewelry" }, parent: null },
  ];
  it("builds the category tree and finds descendants", () => {
    const tree = buildTree(rows, "en");
    expect(tree.map((n) => n.slug)).toEqual(["jewelry", "lace"]);
    expect(tree.find((n) => n.slug === "lace")!.children.map((c) => c.slug)).toEqual(["cord-lace", "george-lace"]);
    expect(descendantIds(rows, "a").sort()).toEqual(["a", "b", "c"]);
    expect(categoryPath(rows, "b", "en").map((p) => p.name)).toEqual(["Lace", "George Lace"]);
  });
  it("survives a category cycle in bad data", () => {
    const bad = [{ _id: "x", parent: "y" }, { _id: "y", parent: "x" }];
    expect(descendantIds(bad, "x").sort()).toEqual(["x", "y"]);
  });
});

describe("permissions", () => {
  it("only the owner manages staff", () => {
    expect(can("owner", "staff.manage")).toBe(true);
    expect(can("manager", "staff.manage")).toBe(false);
    expect(can("staff", "staff.manage")).toBe(false);
  });
  it("support can read but not edit the catalogue", () => {
    expect(can("support", "catalogue.read")).toBe(true);
    expect(can("support", "catalogue.write")).toBe(false);
    expect(can("customer", "catalogue.read")).toBe(false);
  });
});

describe("admin input validation", () => {
  const ok = { name: { en: "Ankara #083" }, category: "507f1f77bcf86cd799439011", priceCents: 2500 };
  it("accepts a minimal product and rejects missing required fields", () => {
    expect(productCreate.safeParse(ok).success).toBe(true);
    expect(productCreate.safeParse({ ...ok, priceCents: undefined }).success).toBe(false);
  });
  it("rejects dollar decimals, negatives and unknown fields (no mass assignment)", () => {
    expect(productCreate.safeParse({ ...ok, priceCents: 25.5 }).success).toBe(false);
    expect(productCreate.safeParse({ ...ok, priceCents: -1 }).success).toBe(false);
    expect(productCreate.safeParse({ ...ok, ratingAverage: 5 }).success).toBe(false);
    expect(productUpdate.safeParse({ viewCount: 9999 }).success).toBe(false);
    expect(productUpdate.safeParse({ reservedStock: 0 }).success).toBe(false);
  });
  it("only allows https image links", () => {
    const img = (url: string) => productUpdate.safeParse({ images: [{ url }] }).success;
    expect(img("https://cdn.example.com/a.jpg")).toBe(true);
    expect(img("javascript:alert(1)")).toBe(false);
    expect(img("http://example.com/a.jpg")).toBe(false);
    expect(img("data:image/png;base64,AAAA")).toBe(false);
  });
  it("allows partial updates and nulls to clear fields", () => {
    expect(productUpdate.safeParse({ priceCents: 3000 }).success).toBe(true);
    expect(productUpdate.safeParse({ discountPercent: null }).success).toBe(true);
    expect(productUpdate.safeParse({ discountPercent: 150 }).success).toBe(false);
  });
});

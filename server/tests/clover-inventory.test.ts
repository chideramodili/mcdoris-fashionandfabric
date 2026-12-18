import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/env", () => ({ getEnv: () => ({ SESSION_SECRET: "x".repeat(40), APP_URL: "https://shop.example.com", CLOVER_ENV: "sandbox" }) }));

import { matchItems, normName, syncProblem, type MatchProduct } from "../src/lib/clover-inventory/match";
import { decrypt, encrypt, makeState, stateIsValid } from "../src/lib/clover-inventory/crypto";
import { applyDelta, backoffMinutes } from "../src/lib/clover-inventory/push";
import { callbackUrl, cloverUrls } from "../src/lib/clover-inventory/urls";
import type { CloverItem } from "../src/lib/clover-inventory/types";

const prod = (id: string, name: string, extra: Partial<MatchProduct> = {}): MatchProduct => ({ id, name, code: null, cloverItemId: null, status: "published", trackStock: true, stockMode: "ready_stock", variantCount: 0, ...extra });
const item = (id: string, name: string, extra: Partial<CloverItem> = {}): CloverItem => ({ id, name, code: null, sku: null, quantity: 10, ...extra });

describe("matching website products to Clover items", () => {
  it("matches by number first (item code or SKU)", () => {
    const m = matchItems([prod("p1", "Mikado White", { code: "7385" })], [item("i1", "Totally different name", { sku: "7385" })]);
    expect(m.links).toEqual([{ productId: "p1", itemId: "i1", by: "code" }]);
  });
  it("falls back to the same name, ignoring capitals and spacing", () => {
    const m = matchItems([prod("p1", "Mikado  White ")], [item("i1", "mikado white")]);
    expect(m.links).toEqual([{ productId: "p1", itemId: "i1", by: "name" }]);
  });
  it("treats different dash styles as the same name", () => {
    expect(normName("Lace – Red")).toBe(normName("lace - red"));
  });
  it("never guesses: two items with the same name are ambiguous and left for a person", () => {
    const m = matchItems([prod("p1", "Bridal Satin")], [item("i1", "Bridal Satin"), item("i2", "Bridal Satin")]);
    expect(m.links).toEqual([]);
    expect(m.ambiguous).toEqual([{ productId: "p1", itemIds: ["i1", "i2"] }]);
    expect(m.unmatchedProducts).toEqual([]);
  });
  it("never guesses: two products with the same name are both left alone", () => {
    const m = matchItems([prod("p1", "Lace"), prod("p2", "Lace")], [item("i1", "Lace")]);
    expect(m.links).toEqual([]);
    expect(m.ambiguous.length).toBe(2);
  });
  it("does not fall back to the name when the number matched several items", () => {
    const m = matchItems([prod("p1", "A", { code: "1" })], [item("i1", "A", { code: "1" }), item("i2", "A", { sku: "1" })]);
    expect(m.links).toEqual([]);
    expect(m.ambiguous.length).toBe(1);
  });
  it("reports what is left on each side", () => {
    const m = matchItems([prod("p1", "Mikado"), prod("p2", "No twin")], [item("i1", "Mikado"), item("i9", "Only in Clover")]);
    expect(m.unmatchedProducts).toEqual(["p2"]);
    expect(m.unmatchedItems).toEqual(["i9"]);
  });
  it("skips products that are already linked, archived, or cannot be synced, and says why", () => {
    const m = matchItems(
      [prod("p1", "Linked", { cloverItemId: "i1" }), prod("p2", "Old", { status: "archived" }), prod("p3", "Bra", { variantCount: 6 }), prod("p4", "Pre", { stockMode: "preorder" }), prod("p5", "Free", { trackStock: false })],
      [item("i1", "Linked"), item("i3", "Bra"), item("i4", "Pre"), item("i5", "Free"), item("i2", "Old")],
    );
    expect(m.links).toEqual([]);
    expect(m.notSynced.map((n) => n.productId).sort()).toEqual(["p3", "p4", "p5"]);
    expect(m.unmatchedItems).not.toContain("i1"); // already taken by p1
  });
  it("describes why a product cannot be synced", () => {
    expect(syncProblem({ trackStock: true, stockMode: "ready_stock", variantCount: 0 })).toBeNull();
    expect(syncProblem({ trackStock: true, stockMode: "ready_stock", variantCount: 2 })).toMatch(/sizes or colours/);
  });
});

describe("Clover stock arithmetic", () => {
  it("takes online sales off Clover's count, never below zero, with part yards", () => {
    expect(applyDelta(10, -2.5)).toBe(7.5);
    expect(applyDelta(1, -3)).toBe(0);
    expect(applyDelta(4, 1)).toBe(5);
    expect(applyDelta(0.1, 0.2)).toBe(0.3);
  });
  it("waits longer after each failed try, up to an hour", () => {
    expect([1, 2, 3, 4].map(backoffMinutes)).toEqual([1, 2, 4, 8]);
    expect(backoffMinutes(20)).toBe(60);
  });
});

describe("saved connection secrets", () => {
  it("encrypts tokens so they are unreadable, and decrypts them back", () => {
    const blob = encrypt("super-secret-token");
    expect(blob).not.toContain("super-secret");
    expect(decrypt(blob)).toBe("super-secret-token");
    expect(encrypt("super-secret-token")).not.toBe(blob); // fresh random value each time
  });
  it("refuses a tampered value", () => {
    const [iv, tag, data] = encrypt("abc").split(".");
    const bad = [iv, tag, Buffer.from("zzzz").toString("base64url")].join(".");
    expect(() => decrypt(bad)).toThrow();
    expect(data).toBeTruthy();
  });
  it("accepts its own connect state, and rejects forged or expired ones", () => {
    const { state } = makeState(600);
    expect(stateIsValid(state)).toBe(true);
    expect(stateIsValid(state.slice(0, -2) + "xx")).toBe(false);
    expect(stateIsValid("a.b.c")).toBe(false);
    expect(stateIsValid(state, Date.now() + 11 * 60_000)).toBe(false);
  });
});

describe("addresses", () => {
  it("uses Clover's sandbox in testing and the real one in production, and our own callback", () => {
    expect(cloverUrls().api).toBe("https://apisandbox.dev.clover.com");
    expect(callbackUrl()).toBe("https://shop.example.com/api/v1/clover/callback");
  });
});

import { describe, expect, it } from "vitest";
import { mergeCartItems } from "../../src/lib/cart-merge";
import { addressCreate, addressUpdate, profileUpdate } from "../../src/lib/account-schemas";
import { passwordResetMessage, verifyEmailMessage } from "../../src/lib/email/account-templates";

const shop = { name: "McDoris Fashion & Fabrics", email: "a@b.com", phone: "1", address: "x" } as never;
const it1 = (product: string, quantity: number, variantId?: string) => ({ product, variantId, quantity, unitPriceCentsAtAdd: 1000 });

describe("mergeCartItems", () => {
  it("adds same product+option and keeps the account's items first", () => {
    const r = mergeCartItems([it1("a", 2), it1("b", 1)], [it1("a", 3), it1("c", 1)], 50);
    expect(r.items.map((i) => [i.product, i.quantity])).toEqual([["a", 5], ["b", 1], ["c", 1]]);
    expect(r.dropped).toBe(0);
  });
  it("treats different variants as different lines", () => {
    expect(mergeCartItems([it1("a", 1, "v1")], [it1("a", 1, "v2")], 50).items).toHaveLength(2);
  });
  it("respects the line limit and counts dropped lines", () => {
    const r = mergeCartItems([it1("a", 1)], [it1("b", 1), it1("c", 1)], 2);
    expect(r.items).toHaveLength(2);
    expect(r.dropped).toBe(1);
  });
  it("does not change its inputs", () => {
    const mine = [it1("a", 1)];
    mergeCartItems(mine, [it1("a", 1)], 50);
    expect(mine[0]!.quantity).toBe(1);
  });
});

describe("account schemas", () => {
  const ok = { name: "A B", line1: "1 Main", city: "Takoma Park", state: "md", postalCode: "20912", country: "us" };
  it("accepts a US address and upper-cases country", () => {
    expect(addressCreate.parse(ok).country).toBe("US");
  });
  it("rejects a bad US ZIP and full state name", () => {
    expect(addressCreate.safeParse({ ...ok, postalCode: "ABC" }).success).toBe(false);
    expect(addressCreate.safeParse({ ...ok, state: "Maryland" }).success).toBe(false);
  });
  it("rejects unknown fields (e.g. a user id)", () => {
    expect(addressCreate.safeParse({ ...ok, user: "x" }).success).toBe(false);
  });
  it("allows partial update but not empty profile update", () => {
    expect(addressUpdate.safeParse({ city: "Silver Spring" }).success).toBe(true);
    expect(profileUpdate.safeParse({}).success).toBe(false);
    expect(profileUpdate.safeParse({ role: "owner" }).success).toBe(false);
    expect(profileUpdate.safeParse({ phone: null }).success).toBe(true);
  });
});

describe("account emails", () => {
  it("escapes the customer's name", () => {
    const m = verifyEmailMessage(shop, "en", "<script>x</script>", "https://x.test/verify-email?token=abc");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("https://x.test/verify-email?token=abc");
  });
  it("has Spanish reset email", () => {
    const m = passwordResetMessage(shop, "es", "Ana", "https://x.test/r");
    expect(m.subject.length).toBeGreaterThan(3);
    expect(m.subject).not.toMatch(/Reset your password/i);
  });
});

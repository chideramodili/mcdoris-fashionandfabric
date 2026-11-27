import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/env", () => ({ getEnv: () => ({ SESSION_SECRET: "x".repeat(40) }) }));
import { base32Decode, base32Encode, decryptSecret, encryptSecret, hashRecovery, hotp, makeChallenge, newRecoveryCodes, newSecret, normaliseRecovery, otpauthUrl, readChallenge, verifyTotp } from "../../src/lib/two-factor";
import { codeOnly, secondFactor } from "../../src/lib/two-factor-flow";

// RFC 6238 test secret is the ASCII text 12345678901234567890; the published 6-digit codes at these Unix times:
const RFC = Buffer.from("12345678901234567890");
describe("authenticator codes follow the RFC 6238 test vectors", () => {
  it.each([[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [2000000000, "279037"]])("time %i -> %s", (t, code) => {
    expect(hotp(RFC, Math.floor(t / 30))).toBe(code);
  });
  it("accepts the right code, a code one step either side, and nothing else", () => {
    const secret = base32Encode(RFC);
    const now = new Date(59_000);
    expect(verifyTotp(secret, "287082", now)).toBe(1);
    expect(verifyTotp(secret, "287082", new Date(59_000 + 30_000))).toBe(1); // phone clock 30s behind
    expect(verifyTotp(secret, "287082", new Date(59_000 + 90_000))).toBeNull(); // too old
    expect(verifyTotp(secret, "000000", now)).toBeNull();
    expect(verifyTotp(secret, "28708", now)).toBeNull();
    expect(verifyTotp(secret, "abcdef", now)).toBeNull();
  });
  it("a code can be used only once (the used time step is remembered)", () => {
    const secret = base32Encode(RFC);
    const step = verifyTotp(secret, "287082", new Date(59_000))!;
    expect(verifyTotp(secret, "287082", new Date(59_000), step)).toBeNull();
    expect(verifyTotp(secret, "287082", new Date(59_000), step - 1)).toBe(step);
  });
});

describe("secrets", () => {
  it("base32 round-trips and new secrets are long and different", () => {
    const b = Buffer.from([1, 2, 3, 250, 251, 252, 0, 9]);
    expect(base32Decode(base32Encode(b))).toEqual(b);
    expect(newSecret()).toHaveLength(32);
    expect(newSecret()).not.toBe(newSecret());
  });
  it("is stored encrypted and tampering is detected", () => {
    const s = newSecret();
    const enc = encryptSecret(s);
    expect(enc).not.toContain(s);
    expect(decryptSecret(enc)).toBe(s);
    const parts = enc.split(".");
    parts[3] = Buffer.from("tampered!!").toString("base64url");
    expect(() => decryptSecret(parts.join("."))).toThrow();
  });
  it("builds the link authenticator apps scan", () => {
    const u = otpauthUrl("McDoris Fashion", "owner@example.com", "ABCDEFGH");
    expect(u).toBe("otpauth://totp/McDoris%20Fashion:owner%40example.com?secret=ABCDEFGH&issuer=McDoris%20Fashion&algorithm=SHA1&digits=6&period=30");
  });
});

describe("recovery codes", () => {
  it("makes 8 different codes, keeps only hashes, and matches however they are typed", () => {
    const { codes, hashes } = newRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    expect(codes[0]).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    expect(hashes[0]).toBe(hashRecovery(codes[0]!.toLowerCase().replace("-", " ")));
    expect(hashes.join()).not.toContain(normaliseRecovery(codes[0]!));
  });
});

describe("sign-in challenge", () => {
  it("is tied to one user and expires after 5 minutes", () => {
    const now = new Date("2026-12-03T10:00:00Z");
    const c = makeChallenge("user123", now);
    expect(readChallenge(c, now)).toBe("user123");
    expect(readChallenge(c, new Date(now.getTime() + 4 * 60_000))).toBe("user123");
    expect(readChallenge(c, new Date(now.getTime() + 6 * 60_000))).toBeNull();
  });
  it("cannot be forged or edited", () => {
    const c = makeChallenge("user123");
    const [p, s] = c.split(".");
    const forged = Buffer.from(JSON.stringify({ u: "owner999", e: Date.now() + 1e6, n: "x" })).toString("base64url");
    expect(readChallenge(`${forged}.${s}`)).toBeNull();
    expect(readChallenge(`${p}.AAAA`)).toBeNull();
    expect(readChallenge("garbage")).toBeNull();
  });
});

describe("what the second step accepts", () => {
  it("takes a 6-digit code (spaces allowed) or a recovery code, never both or neither", () => {
    expect(secondFactor.parse({ code: "123 456" })).toEqual({ code: "123456" });
    expect(secondFactor.safeParse({ recoveryCode: "K7M2P-9XQ4D" }).success).toBe(true);
    expect(secondFactor.safeParse({ code: "123456", recoveryCode: "K7M2P-9XQ4D" }).success).toBe(false);
    expect(secondFactor.safeParse({}).success).toBe(false);
    expect(secondFactor.safeParse({ code: "12345" }).success).toBe(false);
    expect(codeOnly.safeParse({ code: "123456", extra: 1 }).success).toBe(false);
  });
});

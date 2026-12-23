import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const BASE = { MONGODB_URI: "mongodb://127.0.0.1/test", SESSION_SECRET: "x".repeat(40), APP_URL: "https://example.com" };
const saved = { ...process.env };
const SECRET = "s".repeat(32);

async function ip(headers: Record<string, string>, secret?: string) {
  vi.resetModules();
  delete process.env.PROXY_SECRET;
  Object.assign(process.env, BASE, secret ? { PROXY_SECRET: secret } : {});
  const { clientIp } = await import("../src/lib/rate-limit");
  return clientIp(new Request("http://x.test", { headers }) as unknown as NextRequest);
}
afterEach(() => { process.env = { ...saved }; });

describe("clientIp proxy trust", () => {
  it("ignores forwarded visitor address without a matching secret", async () => {
    expect(await ip({ "x-mcd-client-ip": "9.9.9.9", "x-forwarded-for": "1.2.3.4" })).toBe("1.2.3.4");
    expect(await ip({ "x-mcd-client-ip": "9.9.9.9", "x-mcd-proxy-secret": "wrong", "x-forwarded-for": "1.2.3.4" }, SECRET)).toBe("1.2.3.4");
  });
  it("trusts it when the secret matches", async () => {
    expect(await ip({ "x-mcd-client-ip": "9.9.9.9", "x-mcd-proxy-secret": SECRET, "x-forwarded-for": "1.2.3.4" }, SECRET)).toBe("9.9.9.9");
  });
  it("rejects malformed addresses", async () => {
    expect(await ip({ "x-mcd-client-ip": "bad value!", "x-mcd-proxy-secret": SECRET, "x-forwarded-for": "1.2.3.4" }, SECRET)).toBe("1.2.3.4");
  });
});

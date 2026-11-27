import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, shippingSchema } from "../../src/lib/settings";
import { liveRates, parseUspsPrice, resetUspsCache } from "../../src/lib/usps";
import { listRates, type PricedCart } from "../../src/lib/checkout";

let fakeEnv: Record<string, string | undefined> = {};
vi.mock("../src/lib/env", () => ({ getEnv: () => ({ USPS_API_BASE: "https://apis.usps.com", ...fakeEnv }) }));
const cfg = { ...DEFAULT_SETTINGS.shipping, live: { ...DEFAULT_SETTINGS.shipping.live, enabled: true } };

function setEnv(vars: Record<string, string>) {
  fakeEnv = vars;
}

beforeEach(() => resetUspsCache());
afterEach(() => {
  fakeEnv = {};
  vi.restoreAllMocks();
});

describe("parseUspsPrice", () => {
  it("reads the documented shapes and rejects junk", () => {
    expect(parseUspsPrice({ totalBasePrice: 8.45 })).toBe(8.45);
    expect(parseUspsPrice({ rates: [{ price: "7.10" }] })).toBe(7.1);
    expect(parseUspsPrice({ rateOptions: [{ totalPrice: 12.3 }] })).toBe(12.3);
    expect(parseUspsPrice({})).toBeNull();
    expect(parseUspsPrice({ totalBasePrice: -3 })).toBeNull();
    expect(parseUspsPrice(null)).toBeNull();
  });
});

describe("live rates", () => {
  it("is off unless the provider and the setting are on, and only for US ZIPs", async () => {
    setEnv({ SHIPPING_PROVIDER: "none" });
    expect(await liveRates(cfg, "US", "20912", 16)).toBeNull();
    setEnv({ SHIPPING_PROVIDER: "mock" });
    expect(await liveRates(DEFAULT_SETTINGS.shipping, "US", "20912", 16)).toBeNull();
    expect(await liveRates(cfg, "CA", "20912", 16)).toBeNull();
    expect(await liveRates(cfg, "US", "abc", 16)).toBeNull();
    expect(await liveRates(cfg, "US", "20912", 71 * 16)).toBeNull();
  });
  it("mock provider gives a price per service plus the markup", async () => {
    setEnv({ SHIPPING_PROVIDER: "mock" });
    const c = { ...cfg, live: { ...cfg.live, markupCents: 100 } };
    const r = await liveRates(c, "US", "90210-1234", 20);
    expect(r?.map((x) => x.id)).toEqual(["usps:USPS_GROUND_ADVANTAGE", "usps:PRIORITY_MAIL"]);
    expect(r?.[0]?.priceCents).toBe(650 + 240 + 100);
  });
  it("calls USPS with a cached token and converts dollars to cents", async () => {
    setEnv({ SHIPPING_PROVIDER: "usps", USPS_CLIENT_ID: "id", USPS_CLIENT_SECRET: "secret" });
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push(url);
      if (url.endsWith("/oauth2/v3/token")) return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }));
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
      const body = JSON.parse(String(init.body));
      expect(body).toMatchObject({ originZIPCode: "20912", destinationZIPCode: "90210", weight: 1.25 });
      return new Response(JSON.stringify({ totalBasePrice: 9.99 }));
    }));
    const r = await liveRates(cfg, "US", "90210", 20);
    expect(r?.map((x) => x.priceCents)).toEqual([999, 999]);
    expect(calls.filter((u) => u.includes("oauth2")).length).toBe(1);
    await liveRates(cfg, "US", "90210", 20); // served from the quote cache
    expect(calls.length).toBe(3);
    vi.unstubAllGlobals();
  });
  it("returns null (flat-rate fallback) when USPS fails or answers oddly", async () => {
    setEnv({ SHIPPING_PROVIDER: "usps", USPS_CLIENT_ID: "id", USPS_CLIENT_SECRET: "secret" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 500 })));
    expect(await liveRates(cfg, "US", "90210", 20)).toBeNull();
    resetUspsCache();
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith("/token") ? new Response(JSON.stringify({ access_token: "t" })) : new Response("{}"))));
    expect(await liveRates(cfg, "US", "90210", 20)).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("listRates with live pricing", () => {
  const priced: PricedCart = { lines: [], holds: [], subtotalCents: 10000, weightOunces: 16 };
  it("replaces the flat option for US, keeps flat for other countries and when live is off", async () => {
    setEnv({ SHIPPING_PROVIDER: "mock" });
    const s = { ...DEFAULT_SETTINGS, shipping: cfg };
    const us = await listRates(s, priced, { country: "US", postalCode: "20912" });
    expect(us.rates.map((r) => r.id)).toEqual(["usps:USPS_GROUND_ADVANTAGE", "usps:PRIORITY_MAIL"]);
    expect((await listRates(s, priced, { country: "CA", postalCode: "K1A" })).rates[0]?.id).toBe("zone:ca");
    expect((await listRates(DEFAULT_SETTINGS, priced, { country: "US", postalCode: "20912" })).rates[0]?.id).toBe("zone:us");
  });
  it("applies free shipping to the cheapest live option", async () => {
    setEnv({ SHIPPING_PROVIDER: "mock" });
    const s = { ...DEFAULT_SETTINGS, shipping: { ...cfg, freeShippingOverCents: 5000 } };
    const r = (await listRates(s, priced, { country: "US", postalCode: "20912" })).rates;
    expect(r[0]).toMatchObject({ priceCents: 0, free: true });
    expect(r[1]?.priceCents).toBeGreaterThan(0);
  });
});

describe("live settings validation", () => {
  it("rejects a bad origin ZIP or empty services", () => {
    expect(shippingSchema.safeParse({ ...cfg, live: { ...cfg.live, originPostalCode: "2091" } }).success).toBe(false);
    expect(shippingSchema.safeParse({ ...cfg, live: { ...cfg.live, services: [] } }).success).toBe(false);
    expect(shippingSchema.safeParse(cfg).success).toBe(true);
  });
});

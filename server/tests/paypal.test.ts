import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PaymentOrder } from "../src/lib/payments/types";

let fakeEnv: Record<string, string | undefined> = {};
vi.mock("../src/lib/env", () => ({ getEnv: () => ({ APP_URL: "https://shop.test", PAYPAL_ENV: "sandbox", PAYPAL_CLIENT_ID: "cid", PAYPAL_CLIENT_SECRET: "sec", PAYPAL_WEBHOOK_ID: "WH1", ...fakeEnv }) }));

const pp = await import("../src/lib/payments/paypal");
const order: PaymentOrder = {
  number: "MD-1001", email: "a@b.co", items: [], shippingLabel: "Ship", shippingCents: 1200, taxLabel: "Tax", taxCents: 288, discountCents: 0, totalCents: 6288,
  shipTo: { name: "Ada O", line1: "1 Main St", city: "Bethesda", state: "MD", postalCode: "20814", country: "us" },
};

beforeEach(() => {
  fakeEnv = { PAYPAL_PROVIDER: "paypal" };
  pp.resetPaypalToken();
});
afterEach(() => vi.unstubAllGlobals());

function stub(routes: Record<string, (init: RequestInit) => { status?: number; body: unknown }>) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/v1/oauth2/token")) return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }));
    const key = Object.keys(routes).find((k) => url.endsWith(k));
    if (!key) return new Response("{}", { status: 404 });
    const r = routes[key]!(init);
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
  }));
  return calls;
}

describe("money formatting", () => {
  it("writes cents as a PayPal amount and back, with no rounding errors", () => {
    expect(pp.centsToValue(6288)).toBe("62.88");
    expect(pp.centsToValue(5)).toBe("0.05");
    expect(pp.centsToValue(100000)).toBe("1000.00");
    expect(pp.valueToCents("62.88")).toBe(6288);
    expect(pp.valueToCents("10")).toBe(1000);
    expect(pp.valueToCents("10.5")).toBe(1050);
    expect(pp.valueToCents("abc")).toBeNull();
    expect(pp.valueToCents("-1.00")).toBeNull();
    expect(pp.valueToCents(12.5)).toBeNull();
  });
});

describe("creating the PayPal order", () => {
  it("sends our total, our order number and the address, and returns the approval link", async () => {
    const calls = stub({ "/v2/checkout/orders": () => ({ status: 201, body: { id: "5O190127TN364715T", status: "PAYER_ACTION_REQUIRED", links: [{ rel: "self", href: "https://api" }, { rel: "payer-action", href: "https://www.sandbox.paypal.com/checkoutnow?token=5O190127TN364715T" }] } }) });
    const s = await pp.createPaypalSession(order, "McDoris");
    expect(s).toEqual({ sessionId: "5O190127TN364715T", redirectUrl: "https://www.sandbox.paypal.com/checkoutnow?token=5O190127TN364715T" });
    const sent = calls.find((c) => c.url.endsWith("/v2/checkout/orders"))!;
    const body = JSON.parse(String(sent.init.body));
    expect(body.intent).toBe("CAPTURE");
    expect(body.purchase_units[0]).toMatchObject({ custom_id: "MD-1001", amount: { currency_code: "USD", value: "62.88" } });
    expect(body.purchase_units[0].shipping.address.country_code).toBe("US");
    expect(body.payment_source.paypal.experience_context).toMatchObject({ user_action: "PAY_NOW", return_url: "https://shop.test/order/confirmation?paypal=1&order=MD-1001", shipping_preference: "SET_PROVIDED_ADDRESS" });
    expect((sent.init.headers as Record<string, string>).authorization).toBe("Bearer tok");
  });
  it("does not ask PayPal for an address on pickup orders", () => {
    const body = pp.buildOrderBody({ ...order, shipTo: undefined }, "https://r", "https://c", "McDoris");
    expect(body.purchase_units[0]).not.toHaveProperty("shipping");
    expect(body.payment_source.paypal.experience_context.shipping_preference).toBe("NO_SHIPPING");
  });
  it("refuses an approval link that is not on paypal.com", async () => {
    stub({ "/v2/checkout/orders": () => ({ status: 201, body: { id: "X1", links: [{ rel: "payer-action", href: "https://evil.example/paypal.com" }] } }) });
    await expect(pp.createPaypalSession(order, "McDoris")).rejects.toThrow("Unexpected PayPal approval address");
  });
  it("fails clearly when PayPal says no", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stub({ "/v2/checkout/orders": () => ({ status: 422, body: { name: "UNPROCESSABLE_ENTITY" } }) });
    await expect(pp.createPaypalSession(order, "McDoris")).rejects.toThrow("PayPal responded 422");
  });
});

describe("capturing", () => {
  const completed = { status: "COMPLETED", purchase_units: [{ payments: { captures: [{ id: "CAP1", status: "COMPLETED", amount: { currency_code: "USD", value: "62.88" }, custom_id: "MD-1001" }] } }] };
  it("reads a completed capture", async () => {
    stub({ "/capture": () => ({ status: 201, body: completed }) });
    expect(await pp.capturePaypalOrder("ORD1", { number: "MD-1001", totalCents: 6288 })).toEqual({ state: "completed", captureId: "CAP1", amountCents: 6288, currency: "USD", customId: "MD-1001" });
  });
  it("treats a pending capture as pending, not paid", () => {
    const r = pp.parseCapture({ purchase_units: [{ payments: { captures: [{ id: "C", status: "PENDING", amount: { currency_code: "USD", value: "1.00" } }] } }] });
    expect(r?.state).toBe("pending");
    expect(pp.parseCapture({ purchase_units: [{ payments: { captures: [{ id: "C", status: "DECLINED", amount: { currency_code: "USD", value: "1.00" } }] } }] })?.state).toBe("declined");
    expect(pp.parseCapture({})).toBeNull();
  });
  it("on a repeated capture, reads the existing one", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stub({ "/capture": () => ({ status: 422, body: { details: [{ issue: "ORDER_ALREADY_CAPTURED" }] } }), "/v2/checkout/orders/ORD1": () => ({ body: completed }) });
    expect((await pp.capturePaypalOrder("ORD1", { number: "MD-1001", totalCents: 6288 }))?.captureId).toBe("CAP1");
  });
  it("the mock provider needs no network", async () => {
    fakeEnv = { PAYPAL_PROVIDER: "mock" };
    const s = await pp.createPaypalSession(order, "McDoris");
    expect(s.sessionId).toBe("PPMOCKMD-1001");
    expect((await pp.capturePaypalOrder(s.sessionId, { number: "MD-1001", totalCents: 6288 }))?.amountCents).toBe(6288);
  });
});

describe("webhook", () => {
  const headers = new Headers({ "paypal-transmission-id": "t1", "paypal-transmission-sig": "sig", "paypal-cert-url": "https://api.paypal.com/cert", "paypal-auth-algo": "SHA256withRSA", "paypal-transmission-time": "2026-12-07T10:00:00Z" });
  const raw = JSON.stringify({ event_type: "PAYMENT.CAPTURE.COMPLETED", resource: { id: "CAP1", status: "COMPLETED", custom_id: "MD-1001", amount: { currency_code: "USD", value: "62.88" }, supplementary_data: { related_ids: { order_id: "ORD1" } } } });
  it("asks PayPal to verify the call, using our webhook id", async () => {
    const calls = stub({ "/v1/notifications/verify-webhook-signature": () => ({ body: { verification_status: "SUCCESS" } }) });
    expect(await pp.verifyPaypalWebhook(headers, raw)).toBe(true);
    const body = JSON.parse(String(calls.find((c) => c.url.includes("verify-webhook"))!.init.body));
    expect(body).toMatchObject({ webhook_id: "WH1", transmission_id: "t1", auth_algo: "SHA256withRSA" });
  });
  it("rejects a failed or incomplete verification", async () => {
    stub({ "/v1/notifications/verify-webhook-signature": () => ({ body: { verification_status: "FAILURE" } }) });
    expect(await pp.verifyPaypalWebhook(headers, raw)).toBe(false);
    expect(await pp.verifyPaypalWebhook(new Headers(), raw)).toBe(false);
    expect(await pp.verifyPaypalWebhook(headers, "not json")).toBe(false);
  });
  it("reads only completed-capture events", () => {
    expect(pp.parseCaptureEvent(raw)).toMatchObject({ captureId: "CAP1", number: "MD-1001", amountCents: 6288, paypalOrderId: "ORD1" });
    expect(pp.parseCaptureEvent(JSON.stringify({ event_type: "CHECKOUT.ORDER.APPROVED", resource: { id: "x" } }))).toBeNull();
    expect(pp.parseCaptureEvent("{")).toBeNull();
  });
});

import { getEnv } from "../env";
import type { PaymentOrder, PaymentSession } from "./types";

/**
 * PayPal Orders v2: create an order, send the customer to PayPal to approve it, then CAPTURE it (take the money).
 * UNVERIFIED against the real PayPal service until sandbox keys are used: the requests follow PayPal's published API.
 * Our own total is always what is charged, and every capture is checked against it before an order is confirmed.
 */

const BASE = { sandbox: "https://api-m.sandbox.paypal.com", production: "https://api-m.paypal.com" } as const;
const APPROVE_HOSTS = ["paypal.com", "sandbox.paypal.com"];
const TIMEOUT = 15000;

export const centsToValue = (c: number) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;
/** "62.88" -> 6288 without floating point; null if it is not a plain amount. */
export function valueToCents(v: unknown): number | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(v);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || "0") : null;
}

export const paypalEnabled = () => getEnv().PAYPAL_PROVIDER !== "none";

let token: { value: string; expiresAt: number } | null = null;
export const resetPaypalToken = () => {
  token = null;
};

async function accessToken(): Promise<string> {
  if (token && token.expiresAt > Date.now() + 60_000) return token.value;
  const env = getEnv();
  const res = await fetch(`${BASE[env.PAYPAL_ENV]}/v1/oauth2/token`, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`PayPal token request failed (${res.status})`);
  const d = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!d.access_token) throw new Error("PayPal token response had no access_token");
  token = { value: d.access_token, expiresAt: Date.now() + (Number(d.expires_in) || 3000) * 1000 };
  return token.value;
}

async function call(method: "GET" | "POST", path: string, body?: unknown, requestId?: string): Promise<{ status: number; data: any }> {
  const env = getEnv();
  const res = await fetch(`${BASE[env.PAYPAL_ENV]}${path}`, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json", ...(requestId && { "PayPal-Request-Id": requestId }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (res.status === 401) token = null;
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

export function buildOrderBody(o: PaymentOrder, returnUrl: string, cancelUrl: string, shopName: string) {
  const ship = o.shipTo;
  return {
    intent: "CAPTURE",
    purchase_units: [
      {
        reference_id: o.number,
        custom_id: o.number,
        invoice_id: o.number,
        description: clip(`${shopName} order ${o.number}`, 120),
        amount: { currency_code: "USD", value: centsToValue(o.totalCents) },
        ...(ship && {
          shipping: {
            type: "SHIPPING",
            name: { full_name: clip(ship.name, 300) },
            address: { address_line_1: clip(ship.line1, 300), ...(ship.line2 && { address_line_2: clip(ship.line2, 300) }), admin_area_2: clip(ship.city, 120), admin_area_1: clip(ship.state, 300), postal_code: clip(ship.postalCode, 60), country_code: ship.country.toUpperCase() },
          },
        }),
      },
    ],
    payment_source: {
      paypal: {
        experience_context: { brand_name: clip(shopName, 127), user_action: "PAY_NOW", shipping_preference: ship ? "SET_PROVIDED_ADDRESS" : "NO_SHIPPING", return_url: returnUrl, cancel_url: cancelUrl },
      },
    },
  };
}

export async function createPaypalSession(o: PaymentOrder, shopName: string): Promise<PaymentSession> {
  const env = getEnv();
  const returnUrl = `${env.APP_URL}/order/confirmation?paypal=1&order=${encodeURIComponent(o.number)}`;
  const cancelUrl = `${env.APP_URL}/order/confirmation?paypal=cancelled&order=${encodeURIComponent(o.number)}`;
  if (env.PAYPAL_PROVIDER === "mock") return { sessionId: `PPMOCK${o.number}`, redirectUrl: `${returnUrl}&token=PPMOCK${encodeURIComponent(o.number)}&mock=1` };
  const { status, data } = await call("POST", "/v2/checkout/orders", buildOrderBody(o, returnUrl, cancelUrl, shopName), `order-${o.number}`);
  if (status < 200 || status >= 300 || !data?.id) {
    console.error("PayPal create-order failed:", status, JSON.stringify(data).slice(0, 500));
    throw new Error(`PayPal responded ${status}`);
  }
  const links = (data.links ?? []) as { rel?: string; href?: string }[];
  const href = links.find((l) => l.rel === "payer-action")?.href ?? links.find((l) => l.rel === "approve")?.href;
  if (!href) throw new Error("PayPal response had no approval link");
  const url = new URL(href);
  if (url.protocol !== "https:" || !APPROVE_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) throw new Error("Unexpected PayPal approval address");
  return { sessionId: String(data.id), redirectUrl: url.toString() };
}

export type CaptureResult = { state: "completed" | "pending" | "declined"; captureId: string; amountCents: number | null; currency: string; customId: string };

/** Reads a PayPal order (or capture response) and returns the first capture. null when there is none. */
export function parseCapture(data: any): CaptureResult | null {
  const c = data?.purchase_units?.[0]?.payments?.captures?.[0];
  if (!c || typeof c.id !== "string") return null;
  const st = String(c.status ?? "").toUpperCase();
  return {
    state: st === "COMPLETED" ? "completed" : st === "PENDING" ? "pending" : "declined",
    captureId: c.id,
    amountCents: valueToCents(c.amount?.value),
    currency: String(c.amount?.currency_code ?? ""),
    customId: String(c.custom_id ?? data?.purchase_units?.[0]?.custom_id ?? ""),
  };
}

/** Takes the money for an approved PayPal order. If it was already captured, reads the existing capture instead. */
export async function capturePaypalOrder(paypalOrderId: string, expect: { number: string; totalCents: number }): Promise<CaptureResult | null> {
  if (getEnv().PAYPAL_PROVIDER === "mock") return { state: "completed", captureId: `PPMOCKCAP${expect.number}`, amountCents: expect.totalCents, currency: "USD", customId: expect.number };
  const id = encodeURIComponent(paypalOrderId);
  const cap = await call("POST", `/v2/checkout/orders/${id}/capture`, {}, `capture-${paypalOrderId}`);
  if (cap.status >= 200 && cap.status < 300) return parseCapture(cap.data);
  const already = JSON.stringify(cap.data).includes("ORDER_ALREADY_CAPTURED");
  if (already) {
    const got = await call("GET", `/v2/checkout/orders/${id}`);
    if (got.status >= 200 && got.status < 300) return parseCapture(got.data);
  }
  console.error("PayPal capture failed:", cap.status, JSON.stringify(cap.data).slice(0, 500));
  throw new Error(`PayPal capture responded ${cap.status}`);
}

/** Asks PayPal whether a webhook call is genuine. */
export async function verifyPaypalWebhook(headers: Headers, rawBody: string): Promise<boolean> {
  const env = getEnv();
  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return false;
  }
  const h = (k: string) => headers.get(k) ?? "";
  if (!h("paypal-transmission-id") || !h("paypal-transmission-sig") || !h("paypal-cert-url")) return false;
  const { status, data } = await call("POST", "/v1/notifications/verify-webhook-signature", {
    auth_algo: h("paypal-auth-algo"),
    cert_url: h("paypal-cert-url"),
    transmission_id: h("paypal-transmission-id"),
    transmission_sig: h("paypal-transmission-sig"),
    transmission_time: h("paypal-transmission-time"),
    webhook_id: env.PAYPAL_WEBHOOK_ID,
    webhook_event: event,
  });
  return status === 200 && data?.verification_status === "SUCCESS";
}

export type PaypalWebhookCapture = { captureId: string; amountCents: number | null; currency: string; number: string; paypalOrderId: string; status: string };

/** A PAYMENT.CAPTURE.COMPLETED event, or null for any other event. */
export function parseCaptureEvent(raw: string): PaypalWebhookCapture | null {
  let e: any;
  try {
    e = JSON.parse(raw);
  } catch {
    return null;
  }
  if (e?.event_type !== "PAYMENT.CAPTURE.COMPLETED" || typeof e?.resource?.id !== "string") return null;
  return {
    captureId: e.resource.id,
    amountCents: valueToCents(e.resource.amount?.value),
    currency: String(e.resource.amount?.currency_code ?? ""),
    number: String(e.resource.custom_id ?? e.resource.invoice_id ?? ""),
    paypalOrderId: String(e.resource.supplementary_data?.related_ids?.order_id ?? ""),
    status: String(e.resource.status ?? ""),
  };
}

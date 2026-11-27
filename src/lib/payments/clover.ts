import { createHmac, timingSafeEqual } from "node:crypto";
import { getEnv } from "../env";
import type { PaymentOrder, PaymentSession } from "./types";

type Line = { name: string; note: string; price: number; unitQty: number };

const BASE = { sandbox: "https://apisandbox.dev.clover.com", production: "https://api.clover.com" } as const;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/**
 * Clover's Hosted Checkout takes line items only (price in cents), so shipping, sales tax and any discount are
 * sent as their own lines. Tax is never delegated to Clover: our total is the amount charged.
 * Fractional quantities (e.g. 2.5 yards) are sent as one line so unitQty is always a whole number.
 */
export function buildLineItems(o: PaymentOrder): Line[] {
  const lines: Line[] = [];
  for (const i of o.items) {
    const label = i.variantLabel ? `${i.name} (${i.variantLabel})` : i.name;
    if (Number.isInteger(i.quantity)) {
      lines.push({ name: clip(label, 100), note: `Order ${o.number}`, price: i.unitPriceCents, unitQty: i.quantity });
    } else {
      lines.push({ name: clip(`${label} x ${i.quantity}${i.soldBy ? " " + i.soldBy : ""}`, 100), note: `Order ${o.number}`, price: i.lineTotalCents, unitQty: 1 });
    }
  }
  if (o.shippingCents > 0) lines.push({ name: clip(o.shippingLabel, 100), note: `Order ${o.number}`, price: o.shippingCents, unitQty: 1 });
  if (o.taxCents > 0) lines.push({ name: clip(o.taxLabel, 100), note: `Order ${o.number}`, price: o.taxCents, unitQty: 1 });
  if (o.discountCents > 0) lines.push({ name: "Discount", note: `Order ${o.number}`, price: -o.discountCents, unitQty: 1 });

  const sum = lines.reduce((t, l) => t + l.price * l.unitQty, 0);
  if (sum !== o.totalCents) {
    // Never send Clover a total that differs from the order total.
    throw new Error(`Payment lines (${sum}) do not add up to the order total (${o.totalCents})`);
  }
  return lines;
}

export async function createCheckout(o: PaymentOrder): Promise<PaymentSession> {
  const env = getEnv();
  const customer: Record<string, string> = { email: o.email };
  if (env.CLOVER_CUSTOMER_INFO_ENABLED === "true") {
    const [first, ...rest] = (o.name ?? "Customer").trim().split(/\s+/);
    customer.firstName = first || "Customer";
    customer.lastName = rest.join(" ") || "-";
    if (o.phone) customer.phoneNumber = o.phone;
  }

  const res = await fetch(`${BASE[env.CLOVER_ENV]}/invoicingcheckoutservice/v1/checkouts`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      authorization: `Bearer ${env.CLOVER_API_TOKEN}`,
      "x-clover-merchant-id": env.CLOVER_MERCHANT_ID!,
    },
    body: JSON.stringify({ customer, shoppingCart: { lineItems: buildLineItems(o) } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    console.error("Clover create-checkout failed:", res.status, (await res.text()).slice(0, 500));
    throw new Error(`Clover responded ${res.status}`);
  }
  const data = (await res.json()) as { href?: string; checkoutSessionId?: string; expirationTime?: string };
  if (!data.href || !data.checkoutSessionId) throw new Error("Clover response missing href or checkoutSessionId");
  const url = new URL(data.href);
  if (url.protocol !== "https:" || !url.hostname.endsWith("clover.com")) throw new Error("Unexpected payment page address");
  return { sessionId: data.checkoutSessionId, redirectUrl: url.toString(), expiresAt: data.expirationTime ? new Date(data.expirationTime) : undefined };
}

/** Header looks like: t=<timestamp>,v1=<hex HMAC-SHA256 of "<timestamp>.<raw body>"> using the webhook signing secret. */
export function verifySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  const parts: Record<string, string> = {};
  for (const piece of header.split(",")) {
    const i = piece.indexOf("=");
    if (i > 0) parts[piece.slice(0, i).trim()] = piece.slice(i + 1).trim();
  }
  const { t, v1 } = parts;
  if (!t || !v1) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(v1.toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

export type CloverEvent = { type: string; status: string; sessionId: string; paymentId: string; merchantId: string };

/** Reads the webhook body, tolerating different key capitalisation. Returns null if it is not a usable payment event. */
export function parseWebhook(raw: string): CloverEvent | null {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null) return null;
  const m = new Map(Object.entries(body as Record<string, unknown>).map(([k, v]) => [k.toLowerCase(), v]));
  const str = (k: string) => (typeof m.get(k) === "string" ? (m.get(k) as string) : "");
  const sessionId = str("data");
  if (!sessionId) return null;
  return { type: str("type").toUpperCase(), status: str("status").toUpperCase(), sessionId, paymentId: str("id"), merchantId: str("merchantid") };
}

/** Asks Clover for the payment itself and returns what was actually charged. Throws if Clover cannot be reached. */
export async function fetchPayment(paymentId: string): Promise<{ ok: boolean; amountCents: number }> {
  const env = getEnv();
  const res = await fetch(`${BASE[env.CLOVER_ENV]}/v3/merchants/${encodeURIComponent(env.CLOVER_MERCHANT_ID!)}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { accept: "application/json", authorization: `Bearer ${env.CLOVER_API_TOKEN}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Clover payment lookup responded ${res.status}`);
  const p = (await res.json()) as { result?: string; amount?: number; tipAmount?: number };
  return { ok: p.result === "SUCCESS", amountCents: (p.amount ?? 0) + (p.tipAmount ?? 0) };
}

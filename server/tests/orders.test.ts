import { describe, expect, it } from "vitest";
import { checkFulfilmentMove, checkRefund, orderStatusFor } from "../../src/lib/order-admin";
import { esc, orderConfirmation, orderShipped, staffNewOrder } from "../../src/lib/email/templates";
import { newStatusToken, tokenMatches } from "../../src/lib/orders";
import type { IOrder } from "../../src/models/Order";

describe("fulfilment moves", () => {
  it("only moves forward", () => {
    expect(checkFulfilmentMove("unfulfilled", "packed", "shipping")).toBeNull();
    expect(checkFulfilmentMove("packed", "shipped", "shipping")).toBeNull();
    expect(checkFulfilmentMove("shipped", "delivered", "shipping")).toBeNull();
    expect(checkFulfilmentMove("shipped", "packed", "shipping")).not.toBeNull();
    expect(checkFulfilmentMove("delivered", "shipped", "shipping")).not.toBeNull();
    expect(checkFulfilmentMove("packed", "packed", "shipping")).not.toBeNull();
  });
  it("keeps pickup and delivery orders apart", () => {
    expect(checkFulfilmentMove("unfulfilled", "ready_for_pickup", "pickup")).toBeNull();
    expect(checkFulfilmentMove("unfulfilled", "shipped", "pickup")).not.toBeNull();
    expect(checkFulfilmentMove("unfulfilled", "ready_for_pickup", "shipping")).not.toBeNull();
  });
  it("derives the overall order status", () => {
    expect(orderStatusFor("unfulfilled")).toBe("confirmed");
    expect(orderStatusFor("packed")).toBe("processing");
    expect(orderStatusFor("shipped")).toBe("processing");
    expect(orderStatusFor("delivered")).toBe("completed");
  });
});

describe("refund rules", () => {
  it("allows up to the remaining amount only", () => {
    expect(checkRefund(10000, 0, 10000)).toBeNull();
    expect(checkRefund(10000, 0, 10001)).not.toBeNull();
    expect(checkRefund(10000, 4000, 6000)).toBeNull();
    expect(checkRefund(10000, 4000, 6001)).not.toBeNull();
  });
  it("rejects zero, negative and fractional cents", () => {
    expect(checkRefund(10000, 0, 0)).not.toBeNull();
    expect(checkRefund(10000, 0, -5)).not.toBeNull();
    expect(checkRefund(10000, 0, 10.5)).not.toBeNull();
  });
});

describe("order status token", () => {
  it("matches only the right token", () => {
    const { token, hash } = newStatusToken();
    expect(tokenMatches({ statusTokenHash: hash }, token)).toBe(true);
    expect(tokenMatches({ statusTokenHash: hash }, token + "x")).toBe(false);
    expect(tokenMatches({ statusTokenHash: hash }, "")).toBe(false);
  });
});

const shop = { name: "McDoris Fashion & Fabrics", email: "shop@example.com", phones: ["+1 240 940 9615"], whatsapp: "" };
const order = (over: Record<string, unknown> = {}) =>
  ({
    number: "MD-100245",
    language: "en",
    contact: { email: "c@example.com" },
    shippingAddress: { name: "Ada", line1: "1 Main St", city: "Takoma Park", state: "MD", postalCode: "20912", country: "US" },
    shippingMethod: { id: "zone:us", label: "Standard shipping (United States)", type: "shipping" },
    items: [{ name: "Ankara #083", variantLabel: "Orange", quantity: 2, lineTotalCents: 5000 }],
    totals: { subtotalCents: 5000, discountCents: 0, shippingCents: 800, taxCents: 300, taxLabel: "Sales tax", totalCents: 6100 },
    tracking: { carrier: "USPS", number: "9400", url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400" },
    ...over,
  }) as unknown as IOrder;

describe("email templates", () => {
  it("escapes HTML in anything a customer can type", () => {
    expect(esc(`<script>alert("x")</script> & 'y'`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;");
    const evil = order({ shippingAddress: { name: `<img src=x onerror=alert(1)>`, line1: `"><b>`, city: "C", state: "MD", postalCode: "1", country: "US" }, notes: `<script>steal()</script>` });
    for (const out of [orderConfirmation(evil, shop, "https://x.test"), orderShipped(evil, shop, "https://x.test"), staffNewOrder(evil, shop, "https://x.test")]) {
      expect(out.html).not.toContain("<script>");
      expect(out.html).not.toContain("<img src=x");
      expect(out.html).not.toContain(`"><b>`);
    }
  });
  it("does not link a javascript: tracking address", () => {
    const out = orderShipped(order({ tracking: { carrier: "X", number: "1", url: "javascript:alert(1)" } }), shop, "https://x.test");
    expect(out.html).not.toContain("javascript:");
  });
  it("writes the right language and amounts", () => {
    const en = orderConfirmation(order(), shop, "https://x.test");
    expect(en.subject).toBe("Order MD-100245 confirmed");
    expect(en.html).toContain("$61.00");
    expect(en.html).toContain("Sales tax");
    const es = orderConfirmation(order({ language: "es" }), shop, "https://x.test");
    expect(es.subject).toBe("Pedido MD-100245 confirmado");
    expect(es.text).toContain("Todas las ventas son finales.");
  });
  it("uses pickup wording for store pickup", () => {
    const out = orderShipped(order({ shippingMethod: { id: "pickup", label: "Pick up at our store", type: "pickup" }, shippingAddress: undefined }), shop, "https://x.test");
    expect(out.subject).toBe("Order MD-100245 is ready for pickup");
  });
  it("staff alert is English and links to the admin order", () => {
    const out = staffNewOrder(order({ language: "es" }), shop, "https://x.test");
    expect(out.subject).toBe("New order MD-100245 ($61.00)");
    expect(out.html).toContain("/admin/orders/MD-100245");
  });
});

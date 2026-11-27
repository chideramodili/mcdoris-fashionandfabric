import { connectDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";
import { addHistory, markPaid } from "@/lib/orders";
import { fetchPayment, parseWebhook, verifySignature } from "@/lib/payments/clover";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

/**
 * Clover calls this after a Hosted Checkout payment. We trust nothing until the signature checks out, then (by default)
 * ask Clover's API what was really charged. Handled once per order even if Clover sends it again.
 * 2xx = "received, don't resend". 5xx = "try again later".
 */
export const POST = route(async (req) => {
  const env = getEnv();
  if (env.PAYMENT_PROVIDER !== "clover") throw new ApiError(404, "NOT_FOUND", "Not found.");

  const raw = await req.text();
  if (raw.length > 64 * 1024) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Too large.");
  if (!verifySignature(raw, req.headers.get("clover-signature"), env.CLOVER_WEBHOOK_SECRET!)) {
    throw new ApiError(401, "BAD_SIGNATURE", "Invalid signature.");
  }

  const event = parseWebhook(raw);
  if (!event || event.type !== "PAYMENT") return json({ received: true, ignored: true });
  if (event.merchantId && event.merchantId !== env.CLOVER_MERCHANT_ID) return json({ received: true, ignored: true });

  await connectDb();
  const order = await Order.findOne({ "payment.sessionId": event.sessionId });
  if (!order) {
    console.warn("Clover webhook for an unknown checkout session:", event.sessionId);
    return json({ received: true, ignored: true });
  }

  if (event.status !== "APPROVED") {
    await addHistory(order._id, `Payment attempt ${event.status.toLowerCase() || "not approved"}`);
    return json({ received: true });
  }

  if (env.CLOVER_VERIFY_PAYMENTS === "true") {
    let payment;
    try {
      payment = await fetchPayment(event.paymentId);
    } catch (err) {
      console.error("Could not verify Clover payment:", err);
      throw new ApiError(502, "VERIFY_FAILED", "Could not verify the payment yet. Please retry."); // Clover will resend
    }
    if (!payment.ok || payment.amountCents !== order.totals.totalCents) {
      await addHistory(order._id, `Clover reported a payment that does not match this order (charged ${payment.amountCents}, expected ${order.totals.totalCents}). Not confirmed: please check Clover.`, "payment_mismatch");
      return json({ received: true, flagged: true });
    }
    await markPaid(order._id, { paymentId: event.paymentId, amountCents: payment.amountCents });
  } else {
    await markPaid(order._id, { paymentId: event.paymentId, amountCents: order.totals.totalCents });
  }
  return json({ received: true });
});

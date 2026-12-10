import { connectDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";
import { settleCapture } from "@/lib/paypal-flow";
import { parseCaptureEvent, verifyPaypalWebhook } from "@/lib/payments/paypal";
import { Order } from "@/models/Order";

export const dynamic = "force-dynamic";

/**
 * PayPal calls this when a payment is completed (a backup in case the customer closed the page after paying).
 * Nothing is trusted until PayPal itself confirms the call is genuine. 2xx = "received"; 5xx = "try again later".
 */
export const POST = route(async (req) => {
  if (getEnv().PAYPAL_PROVIDER !== "paypal") throw new ApiError(404, "NOT_FOUND", "Not found.");
  const raw = await req.text();
  if (raw.length > 64 * 1024) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Too large.");
  let genuine: boolean;
  try {
    genuine = await verifyPaypalWebhook(req.headers, raw);
  } catch (err) {
    console.error("Could not verify PayPal webhook:", err);
    throw new ApiError(502, "VERIFY_FAILED", "Could not verify the call yet. Please retry.");
  }
  if (!genuine) throw new ApiError(401, "BAD_SIGNATURE", "Invalid signature.");

  const cap = parseCaptureEvent(raw);
  if (!cap) return json({ received: true, ignored: true });
  await connectDb();
  const order = await Order.findOne({ number: cap.number.toUpperCase(), "payment.provider": "paypal" });
  if (!order || (cap.paypalOrderId && order.payment.sessionId !== cap.paypalOrderId)) {
    console.warn("PayPal webhook for an unknown order:", cap.number);
    return json({ received: true, ignored: true });
  }
  await settleCapture(order, { state: "completed", captureId: cap.captureId, amountCents: cap.amountCents, currency: cap.currency, customId: cap.number });
  return json({ received: true });
});

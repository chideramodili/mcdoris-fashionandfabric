import { connectDb } from "./db";
import { ApiError } from "./errors";
import { addHistory, markPaid } from "./orders";
import { capturePaypalOrder, type CaptureResult } from "./payments/paypal";
import { Order, type IOrder } from "../models/Order";

export type PaypalOutcome = "paid" | "pending" | "failed" | "review";

/** Checks a finished capture against the order and confirms the order only if everything matches. */
export async function settleCapture(order: Pick<IOrder, "_id" | "number" | "totals" | "paymentStatus">, cap: CaptureResult): Promise<PaypalOutcome> {
  if (order.paymentStatus === "paid" || order.paymentStatus === "partially_refunded" || order.paymentStatus === "refunded") return "paid";
  if (cap.state === "pending") {
    await addHistory(order._id, "PayPal payment is pending (PayPal is still checking it)");
    return "pending";
  }
  if (cap.state === "declined") {
    await addHistory(order._id, "PayPal payment was declined");
    return "failed";
  }
  if (cap.currency !== "USD" || cap.amountCents !== order.totals.totalCents || (cap.customId && cap.customId !== order.number)) {
    await addHistory(order._id, `PayPal reported a payment that does not match this order (got ${cap.amountCents ?? "?"} ${cap.currency || "?"}, expected ${order.totals.totalCents} USD). Not confirmed: please check PayPal.`, "payment_mismatch");
    return "review";
  }
  await markPaid(order._id, { paymentId: cap.captureId, amountCents: cap.amountCents });
  return "paid";
}

/**
 * The customer came back from PayPal approved: take the money and confirm the order. Safe to repeat. The PayPal
 * order id must be the one we stored for this order, so a made-up id cannot confirm anything.
 */
export async function completePaypalPayment(orderNumber: string, paypalOrderId: string): Promise<PaypalOutcome> {
  await connectDb();
  const order = await Order.findOne({ number: orderNumber.toUpperCase() });
  if (!order || order.payment?.provider !== "paypal" || order.payment.sessionId !== paypalOrderId) throw new ApiError(404, "NOT_FOUND", "Order not found.");
  if (order.paymentStatus === "paid") return "paid";
  let cap: CaptureResult | null;
  try {
    cap = await capturePaypalOrder(paypalOrderId, { number: order.number, totalCents: order.totals.totalCents });
  } catch (err) {
    console.error("PayPal capture error:", err);
    throw new ApiError(502, "PAYMENT_UNAVAILABLE", "We could not confirm the PayPal payment yet. Please try again in a moment.");
  }
  if (!cap) {
    await addHistory(order._id, "PayPal approval was not completed");
    return "failed";
  }
  return settleCapture(order, cap);
}

import { assertCsrf } from "@/lib/csrf";
import { loadCart } from "@/lib/cart";
import { parseLang } from "@/lib/catalogue";
import { checkoutOrderSchema, computeTotals, priceCart } from "@/lib/checkout";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { newStatusToken } from "@/lib/orders";
import { createPaymentSession, providerName } from "@/lib/payments";
import { createPaypalSession, paypalEnabled } from "@/lib/payments/paypal";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { getSessionUser } from "@/lib/session";
import { releaseStock, reserveStock, StockError } from "@/lib/stock";
import { audit } from "@/lib/audit";
import { earnFor, releaseDiscounts, reserveCoupon, reservePoints, resolveDiscounts } from "@/lib/discounts";
import { optBackIn } from "@/lib/unsubscribe";
import { notifyZelleOrder } from "@/lib/notifications";
import { Cart } from "@/models/Cart";
import { Order } from "@/models/Order";
import { nextSequence } from "@/models/Counter";

export const dynamic = "force-dynamic";

const HOLD_MINUTES = 30;

/**
 * Creates the order, holds the stock, and starts the payment. Prices, shipping and tax are recalculated here;
 * nothing the browser says about money is trusted. Guests are allowed.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("checkout-order", clientIp(req), 10, 10 * 60);
  const body = await readJson(req, checkoutOrderSchema);

  const settings = await getSettings();
  const zelle = body.paymentMethod === "zelle";
  if (zelle && !settings.payments.zelle.enabled) throw new ApiError(422, "PAYMENT_METHOD_UNAVAILABLE", "Paying with Zelle is not available right now.", { paymentMethod: "Not available" });
  const paypal = body.paymentMethod === "paypal";
  if (paypal && !(settings.payments.paypal.enabled && paypalEnabled())) throw new ApiError(422, "PAYMENT_METHOD_UNAVAILABLE", "Paying with PayPal is not available right now.", { paymentMethod: "Not available" });
  const { cart } = await loadCart(req, false);
  const priced = await priceCart(cart, settings);
  const isPickup = body.shippingRateId === "pickup";
  const user = await getSessionUser(req, "customer");
  const d = await resolveDiscounts({ settings, subtotalCents: priced.subtotalCents, couponCode: cart?.couponCode, user, redeemPoints: body.redeemPoints });
  const { rate, totals } = await computeTotals(settings, priced, isPickup ? null : (body.shippingAddress ?? null), body.shippingRateId, d.adjustments);

  try {
    await reserveStock(priced.holds);
  } catch (err) {
    if (err instanceof StockError) throw new ApiError(409, "OUT_OF_STOCK", "Sorry, an item in your cart just sold out. Please review your cart.");
    throw err;
  }

  const { token, hash } = newStatusToken();
  const now = new Date();
  let orderId: unknown;
  let number = "";
  try {
    number = `MD-${await nextSequence("order")}`;
    const order = await Order.create({
      number,
      user: user?._id,
      contact: body.contact,
      shippingAddress: isPickup ? undefined : (body.shippingAddress ?? undefined),
      items: priced.lines.map((l) => ({
        product: l.product,
        variantId: l.variantId,
        name: l.name,
        variantLabel: l.variantLabel,
        image: l.image,
        soldBy: l.soldBy,
        unitLabel: l.unitLabel,
        quantity: l.quantity,
        unitPriceCents: l.unitPriceCents,
        lineTotalCents: l.lineTotalCents,
        weightOunces: l.weightOunces,
      })),
      shippingMethod: { id: rate.id, label: rate.label, type: rate.type, estimatedDays: rate.estimatedDays ?? undefined },
      notes: body.notes,
      language: parseLang(req.nextUrl.searchParams.get("lang")),
      marketingOptIn: body.marketingOptIn,
      notify: { sms: body.smsOptIn && settings.messaging.smsEnabled, whatsapp: body.whatsappOptIn && settings.messaging.whatsappEnabled },
      createAccountRequested: body.createAccount,
      acceptedTermsAt: now,
      totals,
      coupon: d.coupon ? { code: d.coupon.code, type: d.coupon.type, discountCents: d.adjustments.couponDiscountCents, freeShipping: d.adjustments.freeShipping } : undefined,
      loyalty: { pointsRedeemed: d.pointsToUse, pointsToEarn: user ? earnFor(settings, priced.subtotalCents, d.adjustments) : 0, pointsReversed: 0 },
      payment: { provider: zelle ? "zelle" : paypal ? "paypal" : providerName() },
      reservation: {
        state: "held",
        expiresAt: new Date(now.getTime() + (zelle ? settings.payments.zelle.holdHours * 60 : HOLD_MINUTES) * 60 * 1000),
        holds: priced.holds.map((h) => ({ product: h.product, variantId: h.variantId ?? undefined, quantity: h.quantity })),
      },
      cart: cart?._id,
      statusTokenHash: hash,
      history: [{ at: now, text: zelle ? "Order placed, waiting for a Zelle payment" : "Order placed, waiting for payment" }],
    });
    orderId = order._id;
    if (body.marketingOptIn) await optBackIn(body.contact.email).catch((e) => console.error("Could not update opt-out:", e));
    // Remember who to remind if this checkout is never completed (cart reminders only go to people who agreed to updates).
    if (cart) {
      await Cart.updateOne(
        { _id: cart._id },
        { $set: { contactEmail: body.contact.email, contactLang: parseLang(req.nextUrl.searchParams.get("lang")), contactConsent: body.marketingOptIn } },
        { timestamps: false },
      ).catch((e) => console.error("Could not save cart contact:", e));
    }
    // Use up the coupon and the points now so two checkouts cannot spend the same ones. Given back if the order is never paid.
    if (d.coupon) await reserveCoupon(d.coupon, order._id, body.contact.email);
    if (user && d.pointsToUse > 0) await reservePoints(user._id, d.pointsToUse, { id: order._id, number });

    if (zelle) {
      const z = settings.payments.zelle;
      await audit(req, user, "order.create", { entity: "order", entityId: number, after: { totalCents: totals.totalCents, provider: "zelle", coupon: d.coupon?.code, pointsUsed: d.pointsToUse }, actorEmail: body.contact.email });
      const saved = await Order.findById(order._id);
      if (saved) await notifyZelleOrder(saved).catch((e) => console.error("Zelle emails failed:", e));
      return json(
        { order: { number, statusToken: token }, payment: { method: "zelle", zelle: { recipient: z.recipient, instructions: z.instructions, amount: { amount: totals.totalCents, currency: "USD" }, reference: number, holdHours: z.holdHours } } },
        { status: 201 },
      );
    }

    const paymentOrder = {
      number,
      email: body.contact.email,
      name: body.shippingAddress?.name,
      phone: body.contact.phone,
      items: priced.lines.map((l) => ({ name: l.name, variantLabel: l.variantLabel, quantity: l.quantity, unitPriceCents: l.unitPriceCents, lineTotalCents: l.lineTotalCents, soldBy: l.soldBy })),
      shippingLabel: rate.label,
      shippingCents: totals.shippingCents,
      taxLabel: totals.taxLabel,
      taxCents: totals.taxCents,
      discountCents: totals.discountCents + totals.loyaltyDiscountCents,
      totalCents: totals.totalCents,
      shipTo: !isPickup && body.shippingAddress ? body.shippingAddress : undefined,
    };
    const session = paypal ? await createPaypalSession(paymentOrder, settings.store.name) : await createPaymentSession(paymentOrder);
    await Order.updateOne({ _id: order._id }, { $set: { "payment.sessionId": session.sessionId } });
    await audit(req, user, "order.create", { entity: "order", entityId: number, after: { totalCents: totals.totalCents, provider: paypal ? "paypal" : providerName(), coupon: d.coupon?.code, pointsUsed: d.pointsToUse }, actorEmail: body.contact.email });

    return json({ order: { number, statusToken: token }, payment: { method: paypal ? "paypal" : "card", redirectUrl: session.redirectUrl } }, { status: 201 });
  } catch (err) {
    // Anything failing after the stock was held must give the stock back and close the order.
    if (orderId) await releaseDiscounts(orderId as string);
    await releaseStock(priced.holds).catch((e) => console.error("Could not release stock:", e));
    if (orderId) {
      await Order.updateOne(
        { _id: orderId },
        { $set: { paymentStatus: "failed", orderStatus: "cancelled", "reservation.state": "released" }, $push: { history: { at: new Date(), text: "Could not start payment. Order cancelled." } } },
      ).catch((e) => console.error("Could not close order:", e));
    }
    if (err instanceof ApiError) throw err;
    console.error("Checkout failed:", err);
    throw new ApiError(502, "PAYMENT_UNAVAILABLE", "We could not start the payment. Please try again in a moment.");
  }
});

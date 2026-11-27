import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { parseLang } from "@/lib/catalogue";
import { cartResponse, loadCart, serializeCart, touch } from "@/lib/cart";
import { COUPON_GENERIC, couponProblem, normaliseCode } from "@/lib/coupons";
import { findCoupon } from "@/lib/discounts";
import { ApiError, readJson, route } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().trim().min(1).max(30) }).strict();

/** Apply a coupon code to the cart. The discount is shown in the cart and recalculated at checkout. */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("coupon-apply", clientIp(req), 20, 10 * 60); // slows down code guessing
  const { code } = await readJson(req, schema);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  const { cart } = await loadCart(req, false);
  if (!cart || cart.items.length === 0) throw new ApiError(409, "EMPTY_CART", "Add something to your cart first.");

  const coupon = await findCoupon(code);
  const subtotal = (await serializeCart({ items: cart.items }, lang)).totals.subtotal.amount;
  const problem = coupon ? couponProblem(coupon, { now: new Date(), subtotalCents: subtotal }) : COUPON_GENERIC;
  if (!coupon || problem) throw new ApiError(422, "COUPON_INVALID", problem ?? COUPON_GENERIC, { code: problem ?? COUPON_GENERIC });

  cart.couponCode = normaliseCode(code);
  touch(cart);
  await cart.save();
  return cartResponse(cart, lang);
});

export const DELETE = route(async (req) => {
  assertCsrf(req);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  const { cart } = await loadCart(req, false);
  if (cart?.couponCode) {
    cart.set("couponCode", undefined);
    await cart.save();
  }
  return cartResponse(cart, lang);
});

import type { NextRequest } from "next/server";
import type { Types } from "mongoose";
import { connectDb } from "./db";
import { COUPON_GENERIC, couponDiscount, couponProblem, normaliseCode } from "./coupons";
import { ApiError } from "./errors";
import { maxRedeemablePoints, pointsEarned, pointsToReverse, redeemProblem, redeemValueCents } from "./loyalty";
import type { Settings } from "./settings";
import { Coupon, type ICoupon } from "../models/Coupon";
import { CouponRedemption } from "../models/CouponRedemption";
import { LoyaltyEntry } from "../models/LoyaltyEntry";
import { Order, type IOrder } from "../models/Order";
import { User, type IUser } from "../models/User";

export type Adjustments = { couponDiscountCents: number; freeShipping: boolean; loyaltyDiscountCents: number };
export const NO_ADJUSTMENTS: Adjustments = { couponDiscountCents: 0, freeShipping: false, loyaltyDiscountCents: 0 };

export type ResolvedDiscounts = {
  coupon: ICoupon | null;
  adjustments: Adjustments;
  pointsToUse: number;
  loyalty: { balance: number; maxRedeemablePoints: number } | null;
};

/** Finds a coupon by code. Unknown codes and unusable codes give the same answer on purpose. */
export async function findCoupon(code: string): Promise<ICoupon | null> {
  await connectDb();
  return Coupon.findOne({ code: normaliseCode(code) }).lean<ICoupon>();
}

/**
 * Works out the coupon and points discounts for a cart. Throws 422 if the cart's coupon or the requested points cannot be used.
 * Coupons never fail silently at checkout: the customer is told, so the total they see is the total they pay.
 */
export async function resolveDiscounts(opts: {
  settings: Settings;
  subtotalCents: number;
  couponCode?: string | null;
  user: IUser | null;
  redeemPoints: number;
}): Promise<ResolvedDiscounts> {
  const { settings, subtotalCents, user } = opts;
  let coupon: ICoupon | null = null;
  let couponDiscountCents = 0;
  let freeShipping = false;

  if (opts.couponCode) {
    coupon = await findCoupon(opts.couponCode);
    const problem = coupon ? couponProblem(coupon, { now: new Date(), subtotalCents }) : COUPON_GENERIC;
    if (problem || !coupon) throw new ApiError(422, "COUPON_INVALID", problem ?? COUPON_GENERIC, { coupon: problem ?? COUPON_GENERIC });
    ({ discountCents: couponDiscountCents, freeShipping } = couponDiscount(coupon, subtotalCents));
  }

  const eligible = subtotalCents - couponDiscountCents;
  let loyaltyDiscountCents = 0;
  let loyalty: ResolvedDiscounts["loyalty"] = null;
  if (user && settings.loyalty.enabled) {
    const balance = user.loyaltyPoints ?? 0;
    loyalty = { balance, maxRedeemablePoints: maxRedeemablePoints(settings.loyalty, balance, eligible) };
  }
  if (opts.redeemPoints > 0) {
    if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Please sign in to use your points.");
    const problem = redeemProblem(settings.loyalty, opts.redeemPoints, user.loyaltyPoints ?? 0, eligible);
    if (problem) throw new ApiError(422, "POINTS_INVALID", problem, { redeemPoints: problem });
    loyaltyDiscountCents = redeemValueCents(settings.loyalty, opts.redeemPoints);
  }
  return { coupon, adjustments: { couponDiscountCents, freeShipping, loyaltyDiscountCents }, pointsToUse: opts.redeemPoints, loyalty };
}

/** Points the customer will earn, from what they pay for products after discounts. */
export function earnFor(settings: Settings, subtotalCents: number, adj: Adjustments): number {
  return pointsEarned(settings.loyalty, subtotalCents - adj.couponDiscountCents - adj.loyaltyDiscountCents);
}

/** Uses up one coupon use for this order. Atomic against the total limit; the per-customer limit is checked right after. */
export async function reserveCoupon(coupon: ICoupon, orderId: Types.ObjectId, email: string): Promise<void> {
  await connectDb();
  const bumped = await Coupon.updateOne(
    { _id: coupon._id, active: true, $or: [{ maxUses: { $exists: false } }, { maxUses: null }, { $expr: { $lt: ["$usedCount", "$maxUses"] } }] },
    { $inc: { usedCount: 1 } },
  );
  if (bumped.modifiedCount !== 1) throw new ApiError(422, "COUPON_INVALID", COUPON_GENERIC, { coupon: COUPON_GENERIC });
  await CouponRedemption.create({ coupon: coupon._id, order: orderId, email: email.toLowerCase() });
  if (coupon.perCustomerLimit != null) {
    const used = await CouponRedemption.countDocuments({ coupon: coupon._id, email: email.toLowerCase(), state: "active" });
    if (used > coupon.perCustomerLimit) {
      await releaseCoupon(orderId);
      throw new ApiError(422, "COUPON_INVALID", "You have already used this code.", { coupon: "You have already used this code." });
    }
  }
}

async function releaseCoupon(orderId: Types.ObjectId | string): Promise<void> {
  const prev = await CouponRedemption.findOneAndUpdate({ order: orderId, state: "active" }, { $set: { state: "released" } });
  if (prev) await Coupon.updateOne({ _id: prev.coupon, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
}

/** Takes the points off the customer's balance for this order. Fails if the balance is no longer enough. */
export async function reservePoints(userId: Types.ObjectId, points: number, order: { id: Types.ObjectId; number: string }): Promise<void> {
  if (points <= 0) return;
  await connectDb();
  const r = await User.updateOne({ _id: userId, loyaltyPoints: { $gte: points } }, { $inc: { loyaltyPoints: -points } });
  if (r.modifiedCount !== 1) throw new ApiError(409, "POINTS_INVALID", "You do not have enough points any more.", { redeemPoints: "Not enough points" });
  await LoyaltyEntry.create({ user: userId, type: "redeem", points: -points, order: order.id, orderNumber: order.number });
}

async function returnPoints(orderId: Types.ObjectId | string): Promise<void> {
  const prev = await LoyaltyEntry.findOneAndUpdate({ order: orderId, type: "redeem", returnedAt: { $exists: false } }, { $set: { returnedAt: new Date() } });
  if (!prev) return;
  await User.updateOne({ _id: prev.user }, { $inc: { loyaltyPoints: -prev.points } });
  await LoyaltyEntry.create({ user: prev.user, type: "redeem_returned", points: -prev.points, order: prev.order, orderNumber: prev.orderNumber, note: "Order was not paid" });
}

/** For an order that was never paid: gives the coupon use and the points back. Safe to call twice. */
export async function releaseDiscounts(orderId: Types.ObjectId | string): Promise<void> {
  await connectDb();
  await releaseCoupon(orderId).catch((e) => console.error("Could not release coupon:", e));
  await returnPoints(orderId).catch((e) => console.error("Could not return points:", e));
}

/** Once, when an order is paid: adds the points it earns. Safe to call twice. */
export async function awardPoints(order: Pick<IOrder, "_id" | "user" | "number" | "loyalty">): Promise<void> {
  const n = order.loyalty?.pointsToEarn ?? 0;
  if (!order.user || n <= 0) return;
  await connectDb();
  const first = await Order.findOneAndUpdate({ _id: order._id, "loyalty.earnedAt": { $exists: false } }, { $set: { "loyalty.earnedAt": new Date() } });
  if (!first) return;
  await User.updateOne({ _id: order.user }, { $inc: { loyaltyPoints: n } });
  await LoyaltyEntry.create({ user: order.user, type: "earn", points: n, order: order._id, orderNumber: order.number });
}

/** After a recorded refund: takes back the matching share of the points the order earned (never below zero). */
export async function reversePointsForRefund(order: Pick<IOrder, "_id" | "user" | "number" | "loyalty" | "totals">, refundedTotalCents: number): Promise<void> {
  const earned = order.loyalty?.pointsToEarn ?? 0;
  if (!order.user || !order.loyalty?.earnedAt || earned <= 0) return;
  const already = order.loyalty.pointsReversed ?? 0;
  const delta = pointsToReverse(earned, already, refundedTotalCents, order.totals.totalCents);
  if (delta <= 0) return;
  await connectDb();
  const claimed = await Order.findOneAndUpdate({ _id: order._id, "loyalty.pointsReversed": already }, { $set: { "loyalty.pointsReversed": already + delta } });
  if (!claimed) return;
  await User.updateOne({ _id: order.user }, [{ $set: { loyaltyPoints: { $max: [0, { $subtract: ["$loyaltyPoints", delta] }] } } }]);
  await LoyaltyEntry.create({ user: order.user, type: "reverse", points: -delta, order: order._id, orderNumber: order.number, note: "Refund" });
}

export type { NextRequest };

import type { LoyaltySettings } from "./settings";

/** Points earned on an order: from what the customer actually pays for products (after discounts), rounded down. */
export function pointsEarned(cfg: LoyaltySettings, baseCents: number): number {
  if (!cfg.enabled || baseCents <= 0) return 0;
  return Math.floor((baseCents * cfg.pointsPerDollar) / 100);
}

export const redeemValueCents = (cfg: LoyaltySettings, points: number) => points * cfg.centsPerPoint;

/** Most points that can be spent on this order. eligibleCents is the products total after any coupon. */
export function maxRedeemablePoints(cfg: LoyaltySettings, balance: number, eligibleCents: number): number {
  if (!cfg.enabled || balance <= 0 || eligibleCents <= 0) return 0;
  const byPercent = Math.floor((eligibleCents * cfg.maxRedeemPercent) / 100 / cfg.centsPerPoint);
  const max = Math.min(balance, byPercent);
  return max >= cfg.minRedeemPoints ? max : 0;
}

/** Message if spending `points` is not allowed, else null. */
export function redeemProblem(cfg: LoyaltySettings, points: number, balance: number, eligibleCents: number): string | null {
  if (points === 0) return null;
  if (!cfg.enabled) return "Loyalty points are not available right now.";
  if (points > balance) return "You do not have that many points.";
  if (points < cfg.minRedeemPoints) return `You need to use at least ${cfg.minRedeemPoints} points at a time.`;
  const max = maxRedeemablePoints(cfg, balance, eligibleCents);
  if (points > max) return `You can use at most ${max} points on this order.`;
  return null;
}

/** Points to take back from a customer after a refund: proportional to the share of the order refunded. */
export function pointsToReverse(earned: number, alreadyReversed: number, refundedTotalCents: number, orderTotalCents: number): number {
  if (earned <= 0 || orderTotalCents <= 0) return 0;
  const target = Math.floor((earned * Math.min(refundedTotalCents, orderTotalCents)) / orderTotalCents);
  return Math.max(0, target - alreadyReversed);
}

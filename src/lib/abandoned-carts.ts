import type { Types } from "mongoose";
import { connectDb } from "./db";
import { getEnv } from "./env";
import { serializeCart } from "./cart";
import { couponProblem } from "./coupons";
import { findCoupon } from "./discounts";
import { sendEmail } from "./email/send";
import { abandonedCartMessage } from "./email/cart-template";
import type { AbandonedCartSettings } from "./settings";
import { getSettings } from "./settings";
import { oneClickUnsubscribeUrl, unsubscribeUrl } from "./unsubscribe";
import { Cart, type ICart } from "../models/Cart";
import { MarketingOptOut } from "../models/MarketingOptOut";
import { Notification } from "../models/Notification";
import { Order } from "../models/Order";
import { User } from "../models/User";

const HOUR = 3600000;
const STALE_DAYS = 7; // carts untouched this long are not worth a reminder

/** Is it time for this cart's next reminder? Pure. */
export function reminderDue(cart: { updatedAt: Date; reminders?: { count: number; lastSentAt?: Date } }, cfg: AbandonedCartSettings, now: Date): boolean {
  const count = cart.reminders?.count ?? 0;
  if (count >= cfg.maxReminders) return false;
  const idleHours = (now.getTime() - cart.updatedAt.getTime()) / HOUR;
  if (idleHours > STALE_DAYS * 24) return false;
  if (count === 0) return idleHours >= cfg.delayHours;
  const last = cart.reminders?.lastSentAt;
  return !!last && (now.getTime() - last.getTime()) / HOUR >= cfg.secondDelayHours;
}

async function recipientFor(cart: ICart): Promise<{ email: string; name?: string; lang: "en" | "es" } | null> {
  if (cart.user) {
    const u = await User.findById(cart.user).select("email name language marketingConsent status role emailVerified").lean();
    if (!u || u.role !== "customer" || u.status !== "active" || !u.emailVerified || !u.marketingConsent) return null;
    return { email: u.email, name: u.name.split(/\s+/)[0], lang: u.language };
  }
  if (cart.contactEmail && cart.contactConsent) return { email: cart.contactEmail, lang: cart.contactLang ?? "en" };
  return null;
}

const markDone = (id: Types.ObjectId, count: number) => Cart.updateOne({ _id: id }, { $set: { "reminders.count": count } }, { timestamps: false });

/** Sends due reminders. Only people who agreed to marketing get one, never someone who unsubscribed, and each reminder is claimed before sending so it cannot go out twice. */
export async function sendAbandonedCartReminders(now = new Date()): Promise<{ checked: number; sent: number }> {
  const settings = await getSettings();
  const cfg = settings.abandonedCart;
  if (!cfg.enabled) return { checked: 0, sent: 0 };
  await connectDb();

  const candidates = await Cart.find({
    "items.0": { $exists: true },
    updatedAt: { $lte: new Date(now.getTime() - cfg.delayHours * HOUR), $gt: new Date(now.getTime() - STALE_DAYS * 24 * HOUR) },
    $or: [{ reminders: { $exists: false } }, { "reminders.count": { $lt: cfg.maxReminders } }],
  })
    .limit(200)
    .lean<ICart[]>();

  let sent = 0;
  for (const cart of candidates) {
    if (!reminderDue(cart, cfg, now)) continue;
    const to = await recipientFor(cart);
    if (!to) continue;
    if (await MarketingOptOut.exists({ email: to.email.toLowerCase() })) {
      await markDone(cart._id, cfg.maxReminders);
      continue;
    }
    // Someone who is paying right now must not get "you forgot something".
    if (await Order.exists({ cart: cart._id, paymentStatus: "pending", "reservation.expiresAt": { $gt: now } })) continue;

    const view = await serializeCart({ items: cart.items }, to.lang);
    const lines = view.items.filter((l) => l.availability !== "out_of_stock");
    if (lines.length === 0) {
      await markDone(cart._id, cfg.maxReminders);
      continue;
    }
    const subtotal = lines.reduce((t, l) => t + l.lineTotal.amount, 0);

    let couponCode: string | undefined;
    if (cfg.couponCode) {
      const c = await findCoupon(cfg.couponCode);
      if (c && !couponProblem(c, { now, subtotalCents: subtotal })) couponCode = c.code;
    }

    // Claim first (a second run, or a second server, finds the count already moved on).
    const count = cart.reminders?.count ?? 0;
    const claimed = await Cart.findOneAndUpdate(
      { _id: cart._id, ...(count === 0 ? { $or: [{ reminders: { $exists: false } }, { "reminders.count": 0 }] } : { "reminders.count": count }) },
      { $set: { "reminders.count": count + 1, "reminders.lastSentAt": now } },
      { timestamps: false },
    );
    if (!claimed) continue;

    const usd = (c: number) => `$${(c / 100).toFixed(2)}`;
    const msg = abandonedCartMessage(settings.store, to.lang, {
      name: to.name,
      lines: lines.map((l) => ({ name: l.product.name, variant: l.variant ? Object.values(l.variant.options).join(" / ") : undefined, quantity: l.quantity, total: usd(l.lineTotal.amount) })),
      subtotal: usd(subtotal),
      cartUrl: `${getEnv().APP_URL}/cart`,
      unsubscribeUrl: unsubscribeUrl(to.email),
      couponCode,
    });
    const result = await sendEmail({ to: to.email, ...msg, headers: { "List-Unsubscribe": `<${oneClickUnsubscribeUrl(to.email)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
    await Notification.create({ type: "abandoned_cart", to: to.email, status: result.ok ? "sent" : "failed", error: result.ok ? undefined : result.error, providerId: result.ok ? result.id : undefined }).catch((e) => console.error("Could not record notification:", e));
    if (result.ok) sent++;
    else console.error(`Abandoned cart email failed: ${result.error}`);
  }
  return { checked: candidates.length, sent };
}

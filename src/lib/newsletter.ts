import { createHash, randomBytes } from "node:crypto";
import { connectDb } from "./db";
import { getEnv } from "./env";
import { sendEmail } from "./email/send";
import { campaignMessage, confirmSubscriptionMessage, welcomeMessage } from "./email/newsletter-template";
import { getSettings } from "./settings";
import { oneClickUnsubscribeUrl, optBackIn, unsubscribeUrl } from "./unsubscribe";
import { Campaign, type ICampaign } from "../models/Campaign";
import { Coupon } from "../models/Coupon";
import { MarketingOptOut } from "../models/MarketingOptOut";
import { Notification } from "../models/Notification";
import { Subscriber, type ISubscriber } from "../models/Subscriber";

type Lang = "en" | "es";
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const CONFIRM_TTL_MS = 48 * 3600 * 1000;
const RESEND_AFTER_MS = 2 * 60 * 1000; // do not email the same person a new confirmation more often than this
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I to avoid mistyping

export const BATCH_SIZE = 25;
const SEND_GAP_MS = 550; // Resend allows about 2 emails a second
const LOCK_MS = 5 * 60 * 1000;
const RUN_BUDGET_MS = 45 * 1000;

const loc = (v: { en?: string; es?: string } | undefined, lang: Lang) => (v?.[lang] || v?.en || "").trim();
const log = (to: string, type: string, r: { ok: boolean; error?: string; id?: string }) =>
  Notification.create({ type, to, status: r.ok ? "sent" : "failed", error: r.ok ? undefined : r.error, providerId: r.ok ? r.id : undefined }).catch(() => undefined);
const unsubHeaders = (email: string) => ({ "List-Unsubscribe": `<${oneClickUnsubscribeUrl(email)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });

/**
 * Starts (or restarts) a sign-up and emails a confirmation link. It always looks the same to the caller, so nobody can learn
 * whether an address is already subscribed. Someone already confirmed gets nothing new.
 */
export async function requestSubscription(input: { email: string; language: Lang; source?: string }, now = new Date()): Promise<void> {
  await connectDb();
  const email = input.email.toLowerCase();
  const existing = await Subscriber.findOne({ email });
  if (existing?.status === "confirmed") return;
  if (existing?.confirmEmailSentAt && now.getTime() - existing.confirmEmailSentAt.getTime() < RESEND_AFTER_MS) return;
  const token = randomBytes(32).toString("base64url");
  const set = { status: "pending" as const, language: input.language, tokenHash: sha256(token), tokenExpiresAt: new Date(now.getTime() + CONFIRM_TTL_MS), confirmEmailSentAt: now };
  try {
    await Subscriber.updateOne({ email }, { $set: set, $setOnInsert: { email, source: input.source } }, { upsert: true });
  } catch (err) {
    if ((err as { code?: number })?.code !== 11000) throw err; // two sign-ups at the same instant: the other one wins
    return;
  }
  const shop = (await getSettings()).store;
  const link = `${getEnv().APP_URL}/newsletter/confirm?token=${encodeURIComponent(token)}`;
  const msg = confirmSubscriptionMessage(shop, input.language, link);
  await log(email, "newsletter_confirm", await sendEmail({ to: email, ...msg }));
}

async function createWelcomeCoupon(cfg: { welcomePercent: number; welcomeMinSubtotalCents: number; welcomeValidDays: number }, email: string, now: Date): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const bytes = randomBytes(8);
    const code = "WELCOME-" + Array.from({ length: 6 }, (_, i) => CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length]).join("");
    try {
      await Coupon.create({
        code,
        description: "Newsletter welcome offer",
        type: "percent",
        percentOff: cfg.welcomePercent,
        minSubtotalCents: cfg.welcomeMinSubtotalCents,
        maxUses: 1,
        perCustomerLimit: 1,
        endsAt: new Date(now.getTime() + cfg.welcomeValidDays * 24 * 3600 * 1000),
        active: true,
        createdBy: `newsletter:${email}`,
      });
      return code;
    } catch (err) {
      if ((err as { code?: number })?.code !== 11000) throw err;
    }
  }
  throw new Error("Could not create a welcome code");
}

/** Uses the emailed link. Returns null if the link is wrong, expired or already used. The welcome code (if switched on) is created once per person. */
export async function confirmSubscription(token: string, now = new Date()): Promise<{ email: string; couponCode: string | null } | null> {
  await connectDb();
  const sub = await Subscriber.findOneAndUpdate(
    { tokenHash: sha256(token), status: "pending", tokenExpiresAt: { $gt: now } },
    { $set: { status: "confirmed", confirmedAt: now }, $unset: { tokenHash: 1, tokenExpiresAt: 1, unsubscribedAt: 1 } },
    { new: true },
  );
  if (!sub) return null;
  await optBackIn(sub.email); // a fresh, confirmed sign-up overrides an earlier unsubscribe
  const settings = await getSettings();
  const cfg = settings.newsletter;
  let code = sub.welcomeCoupon ?? null;
  if (cfg.welcomeCouponEnabled && !code) {
    code = await createWelcomeCoupon(cfg, sub.email, now);
    await Subscriber.updateOne({ _id: sub._id }, { $set: { welcomeCoupon: code } });
  }
  const msg = welcomeMessage(settings.store, sub.language, unsubscribeUrl(sub.email), code && cfg.welcomeCouponEnabled ? { code, percentOff: cfg.welcomePercent, validDays: cfg.welcomeValidDays } : undefined);
  await log(sub.email, "newsletter_welcome", await sendEmail({ to: sub.email, ...msg, headers: unsubHeaders(sub.email) }));
  return { email: sub.email, couponCode: code };
}

async function sendOne(c: Pick<ICampaign, "subject" | "body">, to: { email: string; language: Lang }, prefix = "") {
  const shop = (await getSettings()).store;
  const msg = campaignMessage(shop, to.language, prefix + loc(c.subject, to.language), loc(c.body, to.language), unsubscribeUrl(to.email));
  const r = await sendEmail({ to: to.email, ...msg, headers: unsubHeaders(to.email) });
  await log(to.email, "newsletter_campaign", r);
  return r;
}

/** One test copy to a staff address. Does not touch the subscriber list or the counts. */
export const sendCampaignTest = (c: ICampaign, email: string, language: Lang) => sendOne(c, { email, language }, "[TEST] ");

/** A campaign can only be sent once it has an English subject and body. */
export const campaignReady = (c: Pick<ICampaign, "subject" | "body">) => !!loc({ en: c.subject.en }, "en") && !!loc({ en: c.body.en }, "en");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Sends the next small batch of the campaign that is "sending". Safe to call often and from two places at once: a lock stops overlap,
 * and the position (cursor) moves after every email, so nobody is emailed twice. Unsubscribed people are skipped at the last moment.
 */
export async function runNewsletterBatches(now = new Date()): Promise<{ campaigns: number; sent: number; failed: number; skipped: number }> {
  await connectDb();
  const settings = await getSettings();
  const totals = { campaigns: 0, sent: 0, failed: 0, skipped: 0 };
  if (!settings.newsletter.enabled) return totals;
  const started = Date.now();
  const gap = getEnv().EMAIL_PROVIDER === "console" ? 0 : SEND_GAP_MS;

  while (Date.now() - started < RUN_BUDGET_MS) {
    const campaign = await Campaign.findOneAndUpdate(
      { status: "sending", $or: [{ lockUntil: { $exists: false } }, { lockUntil: null }, { lockUntil: { $lt: new Date() } }] },
      { $set: { lockUntil: new Date(Date.now() + LOCK_MS) } },
      { new: true, sort: { startedAt: 1 } },
    );
    if (!campaign) break;
    totals.campaigns++;
    const subs = await Subscriber.find({ status: "confirmed", ...(campaign.cursor ? { _id: { $gt: campaign.cursor } } : {}) })
      .sort({ _id: 1 })
      .limit(BATCH_SIZE)
      .lean<ISubscriber[]>();
    let handled = 0;
    for (const s of subs) {
      if (Date.now() - started > RUN_BUDGET_MS) break;
      const stillOn = await Campaign.exists({ _id: campaign._id, status: "sending" });
      if (!stillOn) break; // cancelled while we were working
      let field: "sent" | "failed" | "skipped";
      if (await MarketingOptOut.exists({ email: s.email })) field = "skipped";
      else {
        const r = await sendOne(campaign, { email: s.email, language: s.language });
        field = r.ok ? "sent" : "failed";
        if (gap) await sleep(gap);
      }
      totals[field]++;
      await Campaign.updateOne({ _id: campaign._id }, { $set: { cursor: s._id }, $inc: { [field]: 1 } });
      handled++;
    }
    const finished = subs.length < BATCH_SIZE && handled === subs.length; // only when the list really ran out
    await Campaign.updateOne(
      { _id: campaign._id, status: "sending" },
      finished ? { $set: { status: "sent", finishedAt: new Date() }, $unset: { lockUntil: 1 } } : { $unset: { lockUntil: 1 } },
    );
  }
  return totals;
}

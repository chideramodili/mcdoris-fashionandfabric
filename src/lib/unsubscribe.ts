import { createHmac, timingSafeEqual } from "node:crypto";
import { connectDb } from "./db";
import { getEnv } from "./env";
import { Cart } from "../models/Cart";
import { MarketingOptOut } from "../models/MarketingOptOut";
import { Subscriber } from "../models/Subscriber";
import { User } from "../models/User";

const mac = (email: string, secret: string) => createHmac("sha256", secret).update(`unsubscribe:${email}`).digest("base64url");

/** A link token that proves it was issued by us for this address. No database needed; it cannot be forged without SESSION_SECRET. */
export function makeUnsubscribeToken(email: string, secret = getEnv().SESSION_SECRET): string {
  const e = email.trim().toLowerCase();
  return `${Buffer.from(e).toString("base64url")}.${mac(e, secret)}`;
}

export function readUnsubscribeToken(token: string, secret = getEnv().SESSION_SECRET): string | null {
  const [enc, sig] = token.split(".");
  if (!enc || !sig || token.split(".").length !== 2) return null;
  let email: string;
  try {
    email = Buffer.from(enc, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const expected = Buffer.from(mac(email, secret));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given) ? email : null;
}

export async function optOut(email: string): Promise<void> {
  await connectDb();
  const e = email.toLowerCase();
  await MarketingOptOut.updateOne({ email: e }, { $setOnInsert: { email: e } }, { upsert: true }).catch((err) => {
    if (err?.code !== 11000) throw err;
  });
  await User.updateMany({ email: e }, { $set: { marketingConsent: false } });
  await Cart.updateMany({ contactEmail: e }, { $set: { contactConsent: false } }, { timestamps: false });
  await Subscriber.updateOne({ email: e, status: { $ne: "unsubscribed" } }, { $set: { status: "unsubscribed", unsubscribedAt: new Date() }, $unset: { tokenHash: 1, tokenExpiresAt: 1 } });
}

/** Someone who ticks the marketing box again is allowed back on the list. */
export async function optBackIn(email: string): Promise<void> {
  await connectDb();
  await MarketingOptOut.deleteOne({ email: email.toLowerCase() });
}

export const unsubscribeUrl = (email: string) => `${getEnv().APP_URL}/unsubscribe?token=${encodeURIComponent(makeUnsubscribeToken(email))}`;
export const oneClickUnsubscribeUrl = (email: string) => `${getEnv().APP_URL}/api/v1/marketing/unsubscribe?token=${encodeURIComponent(makeUnsubscribeToken(email))}`;

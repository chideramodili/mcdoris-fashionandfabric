import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { RateLimit } from "../models/RateLimit";
import { connectDb } from "./db";
import { getEnv } from "./env";
import { ApiError } from "./errors";

function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Best-effort client IP. Behind Vercel/most proxies, x-forwarded-for is set by the platform.
 * When the website (a separate app) forwards requests to this API, it adds the visitor's address in x-mcd-client-ip together
 * with the shared PROXY_SECRET; we only believe that address when the secret matches, otherwise every visitor would look the same.
 */
export function clientIp(req: NextRequest): string {
  const secret = getEnv().PROXY_SECRET;
  const given = req.headers.get("x-mcd-proxy-secret");
  const forwarded = req.headers.get("x-mcd-client-ip")?.trim();
  if (secret && given && forwarded && sameSecret(given, secret) && /^[0-9a-fA-F:.]{3,45}$/.test(forwarded)) return forwarded;
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || "unknown";
}

/**
 * Fixed-window limiter stored in MongoDB, so it works across serverless instances.
 * Throws 429 with Retry-After once `limit` hits inside `windowSec` are exceeded.
 */
export async function rateLimit(scope: string, id: string, limit: number, windowSec: number): Promise<void> {
  await connectDb();
  const key = `${scope}:${createHash("sha256").update(id).digest("hex").slice(0, 32)}`;
  const now = Date.now();
  const doc = await RateLimit.findOneAndUpdate(
    { key, expiresAt: { $gt: new Date(now) } },
    { $inc: { count: 1 } },
    { new: true },
  );
  let count = doc?.count;
  let expiresAt = doc?.expiresAt;
  if (!doc) {
    expiresAt = new Date(now + windowSec * 1000);
    try {
      await RateLimit.findOneAndUpdate({ key }, { $set: { count: 1, expiresAt } }, { upsert: true, new: true });
      count = 1;
    } catch {
      const retry = await RateLimit.findOneAndUpdate({ key }, { $inc: { count: 1 } }, { new: true });
      count = retry?.count ?? 1;
      expiresAt = retry?.expiresAt ?? expiresAt;
    }
  }
  if ((count ?? 0) > limit) {
    const retryAfter = Math.max(1, Math.ceil(((expiresAt?.getTime() ?? now) - now) / 1000));
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Please wait and try again.", undefined, {
      "Retry-After": String(retryAfter),
    });
  }
}

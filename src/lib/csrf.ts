import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { ApiError } from "./errors";
import { getEnv, isProd } from "./env";

export const CSRF_HEADER = "x-csrf-token";
export const csrfCookieName = () => (isProd() ? "__Host-md_csrf" : "md_csrf");

export function newCsrfToken(): string {
  return randomBytes(32).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Double-submit check plus Origin check. Call on every state-changing request. */
export function assertCsrf(req: NextRequest): void {
  const origin = req.headers.get("origin");
  if (origin) {
    const allowed = new URL(getEnv().APP_URL).origin;
    if (origin !== allowed) throw new ApiError(403, "BAD_ORIGIN", "Request origin is not allowed.");
  }
  const header = req.headers.get(CSRF_HEADER);
  const cookie = req.cookies.get(csrfCookieName())?.value;
  if (!header || !cookie || !safeEqual(header, cookie)) {
    throw new ApiError(403, "CSRF_FAILED", "Security check failed. Refresh the page and try again.");
  }
}

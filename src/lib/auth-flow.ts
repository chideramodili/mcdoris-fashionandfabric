import type { NextRequest } from "next/server";
import { z } from "zod";
import { connectDb } from "./db";
import { ApiError, json, readJson } from "./errors";
import { assertCsrf } from "./csrf";
import { burnVerifyTime, verifyPassword, PASSWORD_MAX } from "./password";
import { clientIp, rateLimit } from "./rate-limit";
import { createSession, setSessionCookie, type SessionKind } from "./session";
import { audit } from "./audit";
import { makeChallenge } from "./two-factor";
import { User, publicUser } from "../models/User";

const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(PASSWORD_MAX),
});

/** Shared by customer and staff login. Staff and customers can never sign in through the other's endpoint. */
export async function login(req: NextRequest, kind: SessionKind) {
  assertCsrf(req);
  const { email, password } = await readJson(req, loginSchema);
  const ip = clientIp(req);
  await rateLimit(`login-ip-${kind}`, ip, kind === "admin" ? 10 : 20, 15 * 60);
  await rateLimit(`login-email-${kind}`, email, 8, 15 * 60);

  await connectDb();
  const generic = new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  const user = await User.findOne({ email }).select("+passwordHash +failedLogins +lockUntil +twoFactor");

  const wrongKind = user ? (kind === "admin") !== (user.role !== "customer") : false;
  if (!user || wrongKind || user.status !== "active") {
    await burnVerifyTime(password);
    await audit(req, null, `auth.${kind}_login_failed`, { actorEmail: email });
    throw generic;
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    await burnVerifyTime(password);
    const wait = Math.ceil((user.lockUntil.getTime() - Date.now()) / 1000);
    throw new ApiError(429, "ACCOUNT_LOCKED", "Too many failed attempts. Try again later.", undefined, {
      "Retry-After": String(wait),
    });
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    const failed = (user.failedLogins ?? 0) + 1;
    const update: Record<string, unknown> = { failedLogins: failed };
    if (failed >= MAX_FAILED) {
      update.lockUntil = new Date(Date.now() + LOCK_MS);
      update.failedLogins = 0;
    }
    await User.updateOne({ _id: user._id }, { $set: update });
    await audit(req, user, `auth.${kind}_login_failed`);
    throw generic;
  }

  if (kind === "admin" && user.twoFactor?.enabled) {
    // Right password, but no session yet: the second step (POST /admin/auth/2fa) must be completed.
    await User.updateOne({ _id: user._id }, { $set: { failedLogins: 0 }, $unset: { lockUntil: "" } });
    await audit(req, user, "auth.admin_login_password_ok");
    return json({ twoFactorRequired: true, challenge: makeChallenge(String(user._id)) });
  }
  await User.updateOne({ _id: user._id }, { $set: { failedLogins: 0, lastLoginAt: new Date() }, $unset: { lockUntil: "" } });
  const { token, expiresAt } = await createSession(req, user._id, kind);
  await audit(req, user, `auth.${kind}_login`);
  const res = json({ user: publicUser(user) });
  setSessionCookie(res, kind, token, expiresAt);
  return res;
}

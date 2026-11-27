import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { connectDb } from "./db";
import { isProd } from "./env";
import { clientIp } from "./rate-limit";
import { Session } from "../models/Session";
import { User, type IUser, type Role } from "../models/User";
import { ApiError } from "./errors";

export type SessionKind = "customer" | "admin";

const TTL_MS: Record<SessionKind, number> = {
  customer: 14 * 24 * 60 * 60 * 1000,
  admin: 8 * 60 * 60 * 1000,
};

export function cookieName(kind: SessionKind): string {
  const base = kind === "admin" ? "md_admin" : "md_session";
  return isProd() ? `__Host-${base}` : base;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(req: NextRequest, userId: IUser["_id"], kind: SessionKind) {
  await connectDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MS[kind]);
  await Session.create({
    tokenHash: sha256(token),
    user: userId,
    kind,
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent")?.slice(0, 300),
    expiresAt,
  });
  return { token, expiresAt };
}

export function setSessionCookie(res: NextResponse, kind: SessionKind, token: string, expiresAt: Date): void {
  res.cookies.set(cookieName(kind), token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: kind === "admin" ? "strict" : "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse, kind: SessionKind): void {
  res.cookies.set(cookieName(kind), "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: kind === "admin" ? "strict" : "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function destroySession(req: NextRequest, kind: SessionKind): Promise<void> {
  const token = req.cookies.get(cookieName(kind))?.value;
  if (!token) return;
  await connectDb();
  await Session.deleteOne({ tokenHash: sha256(token) });
}

/** Returns the signed-in user for this kind of session, or null. */
export async function getSessionUser(req: NextRequest, kind: SessionKind): Promise<IUser | null> {
  const token = req.cookies.get(cookieName(kind))?.value;
  if (!token) return null;
  await connectDb();
  const session = await Session.findOne({ tokenHash: sha256(token), kind, expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await User.findById(session.user);
  if (!user || user.status !== "active") return null;
  const isStaff = user.role !== "customer";
  if ((kind === "admin") !== isStaff) return null;
  return user;
}

export async function requireUser(req: NextRequest): Promise<IUser> {
  const user = await getSessionUser(req, "customer");
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Please sign in.");
  return user;
}

export async function requireStaff(
  req: NextRequest,
  opts: { roles?: readonly Role[]; allowPasswordChange?: boolean } = {},
): Promise<IUser> {
  const user = await getSessionUser(req, "admin");
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Please sign in.");
  if (user.mustChangePassword && !opts.allowPasswordChange) {
    throw new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "You must change your password before continuing.");
  }
  if (opts.roles && !opts.roles.includes(user.role)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission to do that.");
  }
  return user;
}

/** Signs a user out everywhere (optionally keeping the session making the request). */
export async function revokeSessions(userId: IUser["_id"], keepToken?: string): Promise<void> {
  await connectDb();
  const filter: Record<string, unknown> = { user: userId };
  if (keepToken) filter.tokenHash = { $ne: sha256(keepToken) };
  await Session.deleteMany(filter);
}

export function sessionToken(req: NextRequest, kind: SessionKind): string | undefined {
  return req.cookies.get(cookieName(kind))?.value;
}

import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { connectDb } from "./db";
import { AuthToken, type AuthTokenType } from "../models/AuthToken";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const TOKEN_TTL_MS: Record<AuthTokenType, number> = {
  verify_email: 24 * 60 * 60 * 1000,
  reset_password: 60 * 60 * 1000, // password reset links are short-lived
};

/** Makes a fresh single-use token. Older unused tokens of the same kind for this person stop working. */
export async function createAuthToken(userId: Types.ObjectId, type: AuthTokenType): Promise<string> {
  await connectDb();
  await AuthToken.deleteMany({ user: userId, type });
  const token = randomBytes(32).toString("base64url");
  await AuthToken.create({ user: userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TOKEN_TTL_MS[type]) });
  return token;
}

/** Uses a token up. Returns the user id once, or null if it is wrong, expired or already used. */
export async function consumeAuthToken(token: string, type: AuthTokenType): Promise<Types.ObjectId | null> {
  await connectDb();
  const doc = await AuthToken.findOneAndUpdate(
    { tokenHash: sha256(token), type, usedAt: { $exists: false }, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } },
    { new: true },
  );
  return doc ? doc.user : null;
}

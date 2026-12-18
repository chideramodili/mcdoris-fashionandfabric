import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getEnv } from "../env";

const key = (label: string) => createHash("sha256").update(`${label}:${getEnv().SESSION_SECRET}`).digest();

/** AES-256-GCM. Used so Clover's access tokens are not readable in the database. */
export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key("clover-tokens"), iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(blob: string): string {
  const [iv, tag, data] = blob.split(".").map((p) => Buffer.from(p ?? "", "base64url"));
  if (!iv || !tag || !data) throw new Error("Bad encrypted value");
  const d = createDecipheriv("aes-256-gcm", key("clover-tokens"), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export { sha as sha256Hex };

/** The "state" sent to Clover and returned unchanged: proves a callback belongs to a Connect click made here, not by someone else. */
export function makeState(ttlSeconds = 600): { state: string; hash: string; expiresAt: Date } {
  const nonce = randomBytes(18).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = `${nonce}.${exp}`;
  const sig = createHmac("sha256", key("clover-state")).update(body).digest("base64url");
  const state = `${body}.${sig}`;
  return { state, hash: sha(state), expiresAt: new Date(exp * 1000) };
}

export function stateIsValid(state: string, now = Date.now()): boolean {
  const parts = state.split(".");
  if (parts.length !== 3) return false;
  const [nonce, exp, sig] = parts as [string, string, string];
  const expected = createHmac("sha256", key("clover-state")).update(`${nonce}.${exp}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  return Number(exp) * 1000 > now;
}

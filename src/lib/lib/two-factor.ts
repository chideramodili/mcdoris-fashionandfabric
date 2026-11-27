import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { getEnv } from "./env";

/**
 * Two-step sign-in with an authenticator app (RFC 6238 "TOTP": 6 digits, new code every 30 seconds), plus single-use recovery codes.
 * Built on Node's own crypto; nothing is sent to any outside service.
 */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;
const DIGITS = 6;
const WINDOW = 1; // accept the previous and next code too, to allow for clock drift

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of s.replace(/=+$/, "").toUpperCase()) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("bad base32");
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export const newSecret = () => base32Encode(randomBytes(20)); // 160 bits

export function hotp(secret: Buffer, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", secret).update(msg).digest();
  const off = h[h.length - 1]! & 15;
  const bin = ((h[off]! & 0x7f) << 24) | (h[off + 1]! << 16) | (h[off + 2]! << 8) | h[off + 3]!;
  return String(bin % 10 ** DIGITS).padStart(DIGITS, "0");
}

export const stepAt = (now: Date) => Math.floor(now.getTime() / 1000 / STEP_SECONDS);

/** The matching time step if `code` is right, else null. A step at or before `lastStep` is refused, so a code works only once. */
export function verifyTotp(secretB32: string, code: string, now: Date, lastStep = -1): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const secret = base32Decode(secretB32);
  const cur = stepAt(now);
  let hit: number | null = null;
  for (let s = cur - WINDOW; s <= cur + WINDOW; s++) {
    const ok = timingSafeEqual(Buffer.from(hotp(secret, s)), Buffer.from(code)); // checks every step, no early exit
    if (ok && s > lastStep) hit = hit === null ? s : Math.max(hit, s);
  }
  return hit;
}

export function otpauthUrl(issuer: string, account: string, secretB32: string): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;
}

const key = (purpose: string) => Buffer.from(hkdfSync("sha256", getEnv().SESSION_SECRET, "mcdoris", purpose, 32));

/** The secret must be readable again to check codes, so it is stored encrypted (AES-256-GCM) and never returned after setup. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key("2fa-secret"), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptSecret(stored: string): string {
  const [v, iv, tag, ct] = stored.split(".");
  if (v !== "v1" || !iv || !tag || !ct) throw new Error("bad secret");
  const d = createDecipheriv("aes-256-gcm", key("2fa-secret"), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}

const RC_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const RECOVERY_COUNT = 8;
export const hashRecovery = (code: string) => createHash("sha256").update(normaliseRecovery(code)).digest("hex");
export const normaliseRecovery = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** 8 codes like "K7M2P-9XQ4D", shown once. Only their hashes are kept. */
export function newRecoveryCodes(): { codes: string[]; hashes: string[] } {
  const codes = Array.from({ length: RECOVERY_COUNT }, () => {
    const b = randomBytes(10);
    const s = Array.from(b, (x) => RC_ALPHABET[x % RC_ALPHABET.length]).join("");
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
  return { codes, hashes: codes.map(hashRecovery) };
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

/** Proof that the password step succeeded: signed, tied to one user, valid 5 minutes. It is NOT a session. */
export function makeChallenge(userId: string, now = new Date()): string {
  const payload = Buffer.from(JSON.stringify({ u: userId, e: now.getTime() + CHALLENGE_TTL_MS, n: randomBytes(8).toString("hex") })).toString("base64url");
  const sig = createHmac("sha256", key("2fa-challenge")).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function readChallenge(token: string, now = new Date()): string | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const good = createHmac("sha256", key("2fa-challenge")).update(payload).digest("base64url");
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { u?: string; e?: number };
    return typeof p.u === "string" && typeof p.e === "number" && p.e > now.getTime() ? p.u : null;
  } catch {
    return null;
  }
}

import { connectDb } from "../db";
import { getEnv } from "../env";
import { CloverConnection, type ICloverConnection } from "../../models/CloverConnection";
import { decrypt, encrypt } from "./crypto";
import { CloverNotConnectedError } from "./types";
import { callbackUrl, cloverUrls } from "./urls";

export type Access = { merchantId: string; token: string; api: string };
type Tokens = { access_token: string; refresh_token: string; access_token_expiration: number; refresh_token_expiration: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const unixToDate = (n: number) => new Date(n * (n < 1e11 ? 1000 : 1)); // Clover sends Unix seconds

export async function getConnection(): Promise<ICloverConnection & { _id: unknown }> {
  await connectDb();
  const c = await CloverConnection.findOneAndUpdate({ key: "main" }, { $setOnInsert: { key: "main" } }, { upsert: true, new: true }).lean();
  return c as ICloverConnection & { _id: unknown };
}

/** "token" = the sandbox shortcut (a test token in .env), "oauth" = the real "Connect Clover" approval. */
export function authMode(): "token" | "oauth" {
  return getEnv().CLOVER_REST_TOKEN ? "token" : "oauth";
}

export async function isConnected(): Promise<boolean> {
  const env = getEnv();
  if (env.CLOVER_REST_TOKEN) return !!env.CLOVER_MERCHANT_ID;
  const c = await getConnection();
  return !!c.refreshTokenEnc && !c.needsReconnect;
}

async function post(path: string, body: unknown): Promise<Tokens> {
  const res = await fetch(`${cloverUrls().api}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    console.error("Clover OAuth call failed:", path, res.status, (await res.text()).slice(0, 300));
    const err = new Error(`Clover responded ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as Tokens;
}

export async function exchangeCode(code: string): Promise<Tokens> {
  const env = getEnv();
  return post("/oauth/v2/token", { client_id: env.CLOVER_APP_ID, client_secret: env.CLOVER_APP_SECRET, code });
}

export function authorizeUrl(state: string): string {
  const q = new URLSearchParams({ client_id: getEnv().CLOVER_APP_ID ?? "", redirect_uri: callbackUrl(), state });
  return `${cloverUrls().authorize}?${q}`;
}

export async function saveTokens(merchantId: string, t: Tokens, by?: string): Promise<void> {
  await connectDb();
  await CloverConnection.updateOne(
    { key: "main" },
    {
      $set: {
        merchantId,
        accessTokenEnc: encrypt(t.access_token),
        refreshTokenEnc: encrypt(t.refresh_token),
        accessExpiresAt: unixToDate(t.access_token_expiration),
        refreshExpiresAt: unixToDate(t.refresh_token_expiration),
        needsReconnect: false,
        ...(by ? { connectedAt: new Date(), connectedByEmail: by } : {}),
      },
      $unset: { lastError: "", pendingStateHash: "", pendingStateExpiresAt: "", refreshLockUntil: "" },
    },
    { upsert: true },
  );
}

/** A usable address + token. Refreshes the token when it is about to expire (Clover refresh tokens work once, so only one process may refresh). */
export async function getAccess(): Promise<Access> {
  const env = getEnv();
  const api = cloverUrls().api;
  if (env.CLOVER_REST_TOKEN) {
    if (!env.CLOVER_MERCHANT_ID) throw new CloverNotConnectedError("CLOVER_MERCHANT_ID is not set.");
    return { merchantId: env.CLOVER_MERCHANT_ID, token: env.CLOVER_REST_TOKEN, api };
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const c = await getConnection();
    if (!c.refreshTokenEnc || !c.accessTokenEnc || !c.merchantId) throw new CloverNotConnectedError();
    if (c.needsReconnect) throw new CloverNotConnectedError("Clover needs to be connected again.");
    if (c.accessExpiresAt && c.accessExpiresAt.getTime() - Date.now() > 120_000) return { merchantId: c.merchantId, token: decrypt(c.accessTokenEnc), api };

    const now = new Date();
    const got = await CloverConnection.findOneAndUpdate(
      { key: "main", $or: [{ refreshLockUntil: { $exists: false } }, { refreshLockUntil: { $lt: now } }] },
      { $set: { refreshLockUntil: new Date(now.getTime() + 30_000) } },
      { new: true },
    ).lean();
    if (!got) {
      await sleep(1500); // another request is refreshing; read the new token next time round
      continue;
    }
    try {
      const t = await post("/oauth/v2/refresh", { client_id: env.CLOVER_APP_ID, refresh_token: decrypt(c.refreshTokenEnc) });
      await saveTokens(c.merchantId, t);
      return { merchantId: c.merchantId, token: t.access_token, api };
    } catch (err) {
      const status = (err as { status?: number }).status;
      await CloverConnection.updateOne(
        { key: "main" },
        { $set: { lastError: status && status < 500 ? "Clover rejected the saved connection. Please connect Clover again." : "Could not reach Clover to renew the connection.", ...(status && status < 500 ? { needsReconnect: true } : {}) }, $unset: { refreshLockUntil: "" } },
      );
      throw new CloverNotConnectedError("Could not renew the Clover connection.");
    }
  }
  throw new CloverNotConnectedError("Could not renew the Clover connection.");
}

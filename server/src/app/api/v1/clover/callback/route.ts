import { NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { route } from "@/lib/errors";
import { exchangeCode, saveTokens } from "@/lib/clover-inventory/auth";
import { sha256Hex, stateIsValid } from "@/lib/clover-inventory/crypto";
import { inventoryProvider } from "@/lib/clover-inventory";
import { CloverConnection } from "@/models/CloverConnection";

export const dynamic = "force-dynamic";

const back = (result: "connected" | "error") => NextResponse.redirect(`${getEnv().APP_URL.replace(/\/$/, "")}/admin/settings/clover?clover=${result}`, 302);

/**
 * Clover sends the shop owner back here after she approves the app (?code=…&merchant_id=…&state=…).
 * No staff cookie can be relied on here (the browser arrives from another site), so the one-time `state` made when she
 * clicked Connect is what proves this belongs to us. It works once and expires after 10 minutes.
 */
export const GET = route(async (req) => {
  const p = req.nextUrl.searchParams;
  const code = p.get("code");
  const merchantId = p.get("merchant_id");
  const state = p.get("state");
  if (!code || !merchantId || !state || inventoryProvider() === "none" || !stateIsValid(state)) return back("error");

  await connectDb();
  // Claim the pending attempt in one step so the same link cannot be used twice.
  const claimed = await CloverConnection.findOneAndUpdate(
    { key: "main", pendingStateHash: sha256Hex(state), pendingStateExpiresAt: { $gt: new Date() } },
    { $unset: { pendingStateHash: "", pendingStateExpiresAt: "" } },
  );
  if (!claimed) return back("error");

  try {
    const tokens =
      inventoryProvider() === "mock"
        ? { access_token: "mock", refresh_token: "mock", access_token_expiration: Math.floor(Date.now() / 1000) + 3600, refresh_token_expiration: Math.floor(Date.now() / 1000) + 86400 }
        : await exchangeCode(code);
    await saveTokens(merchantId, tokens, "owner");
    return back("connected");
  } catch (err) {
    console.error("Clover connect failed:", err);
    await CloverConnection.updateOne({ key: "main" }, { $set: { lastError: "Connecting to Clover did not work. Please try again." } });
    return back("error");
  }
});

import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { getEnv } from "@/lib/env";
import { authorizeUrl } from "@/lib/clover-inventory/auth";
import { makeState } from "@/lib/clover-inventory/crypto";
import { inventoryProvider } from "@/lib/clover-inventory";
import { callbackUrl } from "@/lib/clover-inventory/urls";
import { CloverConnection } from "@/models/CloverConnection";

export const dynamic = "force-dynamic";

/** Owner only. Returns { url }: send the browser there; Clover asks the shop owner to approve, then returns to /api/v1/clover/callback. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("clover.connect") });
  const provider = inventoryProvider();
  if (provider === "none") throw new ApiError(404, "NOT_AVAILABLE", "Clover stock sync is not switched on for this site.");
  if (provider === "clover" && getEnv().CLOVER_REST_TOKEN) throw new ApiError(409, "NOT_NEEDED", "This server uses a sandbox test token, so there is nothing to connect.");
  const { state, hash, expiresAt } = makeState();
  await connectDb();
  await CloverConnection.updateOne({ key: "main" }, { $set: { pendingStateHash: hash, pendingStateExpiresAt: expiresAt } }, { upsert: true });
  await audit(req, actor, "clover.connect_start", { entity: "clover", entityId: "main" });
  // The mock goes straight back to our own callback so the whole flow can be tried locally.
  const url = provider === "mock" ? `${callbackUrl()}?code=mock&merchant_id=MOCKMERCHANT&state=${encodeURIComponent(state)}` : authorizeUrl(state);
  return json({ url });
});

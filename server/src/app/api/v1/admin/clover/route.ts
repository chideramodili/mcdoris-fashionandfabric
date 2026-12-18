import { z } from "zod";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { authMode, getConnection, isConnected } from "@/lib/clover-inventory/auth";
import { inventoryProvider } from "@/lib/clover-inventory";
import { Product } from "@/models/Product";
import { StockPush } from "@/models/StockPush";
import { CloverConnection } from "@/models/CloverConnection";
import { ApiError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/** Where the Clover stock sync stands. Safe to show to any manager: no keys or tokens are ever included. */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("clover.read") });
  const provider = inventoryProvider();
  await connectDb();
  const c = await getConnection();
  const [linkedProducts, pending, failed] = await Promise.all([
    Product.countDocuments({ "clover.itemId": { $type: "string" } }),
    StockPush.countDocuments({ status: "pending" }),
    StockPush.countDocuments({ status: "failed" }),
  ]);
  return json({
    available: provider !== "none", // false = switched off in the server settings; hide the Clover screens
    provider,
    authMode: provider === "clover" ? authMode() : null,
    connected: provider === "none" ? false : provider === "mock" ? true : await isConnected(),
    needsReconnect: c.needsReconnect,
    merchantId: c.merchantId ?? null,
    connectedAt: c.connectedAt ? c.connectedAt.toISOString() : null,
    enabled: c.enabled,
    lastSyncAt: c.lastSyncAt ? c.lastSyncAt.toISOString() : null,
    lastError: c.lastError ?? null,
    lastSummary: (c.lastSummary ?? null) as Record<string, unknown> | null,
    linkedProducts,
    pendingUpdates: pending, // online sales still waiting to be sent to Clover
    failedUpdates: failed,
  });
});

const patch = z.object({ enabled: z.boolean() }).strict();

/** Turns the stock sync on or off. Preview first (POST /admin/clover/sync with dryRun), because the first real sync replaces website counts with Clover's. */
export const PATCH = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("clover.write") });
  const body = await readJson(req, patch);
  if (inventoryProvider() === "none") throw new ApiError(404, "NOT_AVAILABLE", "Clover stock sync is not switched on for this site.");
  if (body.enabled && inventoryProvider() === "clover" && !(await isConnected())) {
    throw new ApiError(409, "NOT_CONNECTED", "Connect Clover first.");
  }
  await connectDb();
  await CloverConnection.updateOne({ key: "main" }, { $set: { enabled: body.enabled } }, { upsert: true });
  await audit(req, actor, body.enabled ? "clover.sync_on" : "clover.sync_off", { entity: "clover", entityId: "main" });
  return json({ enabled: body.enabled });
});

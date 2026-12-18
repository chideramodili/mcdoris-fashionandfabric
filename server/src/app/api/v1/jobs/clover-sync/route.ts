import { timingSafeEqual } from "node:crypto";
import { connectDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";
import { getInventoryClient } from "@/lib/clover-inventory";
import { getConnection } from "@/lib/clover-inventory/auth";
import { processPushes } from "@/lib/clover-inventory/push";
import { runSync } from "@/lib/clover-inventory/sync";

export const dynamic = "force-dynamic";

/**
 * Keeps the website's stock in step with Clover (Clover is the master). Call every 5 minutes with  Authorization: Bearer <CRON_SECRET>.
 * Does nothing unless the sync was switched on in admin. Online sales that could not be sent to Clover earlier are retried here too.
 */
export const GET = route(async (req) => {
  const secret = getEnv().CRON_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const ok = !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) throw new ApiError(401, "UNAUTHENTICATED", "Unauthorized.");

  const client = getInventoryClient();
  await connectDb();
  if (!client || !(await getConnection()).enabled) return json({ skipped: true });
  try {
    const summary = await runSync({ client });
    return json({ skipped: false, changes: summary.changes.length, newLinks: summary.newLinks.length, pushed: summary.pushed });
  } catch (err) {
    console.error("Scheduled Clover sync failed:", err);
    await processPushes(client).catch(() => undefined); // still try to send pending sales
    return json({ skipped: false, error: true });
  }
});

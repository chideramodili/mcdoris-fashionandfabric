import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { getInventoryClient, CloverNotConnectedError } from "@/lib/clover-inventory";
import { runSync } from "@/lib/clover-inventory/sync";

export const dynamic = "force-dynamic";

const schema = z.object({ dryRun: z.boolean().default(false) }).strict();

/**
 * Runs the stock sync now. { dryRun: true } only reports what would change (new links, stock counts that would be replaced)
 * and writes nothing: use it before switching the sync on for the first time.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("clover.write") });
  const { dryRun } = await readJson(req, schema);
  if (!getInventoryClient()) throw new ApiError(404, "NOT_AVAILABLE", "Clover stock sync is not switched on for this site.");
  try {
    const summary = await runSync({ dryRun });
    if (!dryRun) await audit(req, actor, "clover.sync", { entity: "clover", entityId: "main", after: { changes: summary.changes.length, newLinks: summary.newLinks.length } });
    return json({ summary });
  } catch (err) {
    if (err instanceof CloverNotConnectedError) throw new ApiError(409, "NOT_CONNECTED", err.message);
    if ((err as Error).message === "A sync is already running.") throw new ApiError(409, "BUSY", "A sync is already running. Try again in a minute.");
    console.error("Clover sync failed:", err);
    throw new ApiError(502, "CLOVER_UNAVAILABLE", "Could not reach Clover. Please try again in a few minutes.");
  }
});

import { timingSafeEqual } from "node:crypto";
import { sendAbandonedCartReminders } from "@/lib/abandoned-carts";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";

export const dynamic = "force-dynamic";

/** Sends cart reminders (if switched on in Settings). Call hourly with  Authorization: Bearer <CRON_SECRET>. */
export const GET = route(async (req) => {
  const secret = getEnv().CRON_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const ok = !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) throw new ApiError(401, "UNAUTHENTICATED", "Unauthorized.");
  return json(await sendAbandonedCartReminders());
});

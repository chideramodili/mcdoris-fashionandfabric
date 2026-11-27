import { timingSafeEqual } from "node:crypto";
import { getEnv } from "@/lib/env";
import { ApiError, json, route } from "@/lib/errors";
import { runNewsletterBatches } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Sends the next batch of any newsletter that is being sent. Call every minute with  Authorization: Bearer <CRON_SECRET>. */
export const GET = route(async (req) => {
  const secret = getEnv().CRON_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const ok = !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) throw new ApiError(401, "UNAUTHENTICATED", "Unauthorized.");
  return json(await runNewsletterBatches());
});

import { after } from "next/server";
import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { requestSubscription } from "@/lib/newsletter";
import { subscribeSchema } from "@/lib/newsletter-schemas";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * Newsletter sign-up (step 1 of 2). We email a confirmation link; nobody is subscribed until they click it.
 * The answer is always the same, whether or not the address is already known.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("newsletter-ip", clientIp(req), 10, 60 * 60);
  const body = await readJson(req, subscribeSchema);
  if (!(await getSettings()).newsletter.enabled) throw new ApiError(404, "NOT_AVAILABLE", "The newsletter is not open yet.");
  if (body.website) return json({ ok: true }, { status: 202 }); // spam trap filled: pretend it worked
  await rateLimit("newsletter-email", body.email, 3, 60 * 60);
  after(() => requestSubscription({ email: body.email, language: body.language, source: body.source }).catch((e) => console.error("Newsletter sign-up failed:", e)));
  return json({ ok: true }, { status: 202 });
});

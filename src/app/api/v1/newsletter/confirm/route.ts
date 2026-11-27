import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { confirmSubscription } from "@/lib/newsletter";
import { confirmSchema } from "@/lib/newsletter-schemas";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Newsletter sign-up (step 2). The frontend page /newsletter/confirm?token=... calls this. Returns the welcome code if the shop gives one. */
export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("newsletter-confirm", clientIp(req), 20, 60 * 60);
  const { token } = await readJson(req, confirmSchema);
  const done = await confirmSubscription(token);
  if (!done) throw new ApiError(400, "INVALID_TOKEN", "This confirmation link is not valid or has expired. Please sign up again.");
  return json({ ok: true, couponCode: done.couponCode });
});

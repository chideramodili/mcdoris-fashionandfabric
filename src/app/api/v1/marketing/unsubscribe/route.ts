import { z } from "zod";
import { json, route, ApiError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { optOut, readUnsubscribeToken } from "@/lib/unsubscribe";

export const dynamic = "force-dynamic";

/**
 * Stops marketing emails (cart reminders) for the address in the link. Needs only the token, no sign-in and no CSRF header,
 * because email programs call it directly (one-click unsubscribe). The token cannot be forged and the only effect is opting out.
 * Token comes from ?token= or a JSON body { token }.
 */
export const POST = route(async (req) => {
  await rateLimit("unsubscribe", clientIp(req), 30, 10 * 60);
  let token = req.nextUrl.searchParams.get("token");
  if (!token) {
    const body = await req.json().catch(() => ({}));
    const parsed = z.object({ token: z.string().max(500) }).safeParse(body);
    token = parsed.success ? parsed.data.token : null;
  }
  const email = token ? readUnsubscribeToken(token) : null;
  if (!email) throw new ApiError(400, "INVALID_TOKEN", "This unsubscribe link is not valid.");
  await optOut(email);
  return json({ ok: true });
});

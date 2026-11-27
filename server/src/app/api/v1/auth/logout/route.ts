import { assertCsrf } from "@/lib/csrf";
import { json, route } from "@/lib/errors";
import { clearSessionCookie, destroySession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  assertCsrf(req);
  await destroySession(req, "customer");
  const res = json({ ok: true });
  clearSessionCookie(res, "customer");
  return res;
});

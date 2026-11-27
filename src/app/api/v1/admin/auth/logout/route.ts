import { assertCsrf } from "@/lib/csrf";
import { json, route } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { clearSessionCookie, destroySession, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  assertCsrf(req);
  const user = await getSessionUser(req, "admin");
  await destroySession(req, "admin");
  if (user) await audit(req, user, "auth.admin_logout");
  const res = json({ ok: true });
  clearSessionCookie(res, "admin");
  return res;
});

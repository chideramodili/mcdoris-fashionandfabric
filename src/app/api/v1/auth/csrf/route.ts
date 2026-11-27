import { csrfCookieName, newCsrfToken } from "@/lib/csrf";
import { isProd } from "@/lib/env";
import { json, route } from "@/lib/errors";

export const dynamic = "force-dynamic";

/** Issues a CSRF token. The same value is set in an httpOnly cookie and returned for the X-CSRF-Token header. */
export const GET = route(async () => {
  const token = newCsrfToken();
  const res = json({ csrfToken: token });
  res.cookies.set(csrfCookieName(), token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
});

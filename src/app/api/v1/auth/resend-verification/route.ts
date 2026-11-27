import { after } from "next/server";
import { assertCsrf } from "@/lib/csrf";
import { json, route } from "@/lib/errors";
import { sendVerificationEmail } from "@/lib/account-mail";
import { rateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  assertCsrf(req);
  const user = await requireUser(req);
  await rateLimit("resend-verification", String(user._id), 3, 60 * 60);
  if (!user.emailVerified) {
    after(() => sendVerificationEmail(user).catch((e) => console.error("Verification email failed:", e)));
  }
  return json({ ok: true });
});

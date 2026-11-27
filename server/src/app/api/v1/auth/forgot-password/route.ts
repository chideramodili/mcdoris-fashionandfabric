import { after } from "next/server";
import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { json, readJson, route } from "@/lib/errors";
import { sendPasswordResetEmail } from "@/lib/account-mail";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(254)) }).strict();

/**
 * Always answers the same way, whether or not the email has an account, and the email is sent after the
 * response, so neither the message nor the response time reveals which emails are registered.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  const { email } = await readJson(req, schema);
  await rateLimit("forgot-ip", clientIp(req), 10, 60 * 60);
  await rateLimit("forgot-email", email, 3, 60 * 60);

  await connectDb();
  const user = await User.findOne({ email, role: "customer", status: "active" });
  if (user) after(() => sendPasswordResetEmail(user).catch((e) => console.error("Reset email failed:", e)));
  return json({ ok: true });
});

import { after } from "next/server";
import { z } from "zod";
import { sendVerificationEmail } from "@/lib/account-mail";
import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { PASSWORD_MAX, PASSWORD_MIN, hashPassword } from "@/lib/password";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createSession, setSessionCookie } from "@/lib/session";
import { audit } from "@/lib/audit";
import { User, publicUser } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`).max(PASSWORD_MAX),
  phone: z.string().trim().max(30).optional(),
  language: z.enum(["en", "es"]).default("en"),
  marketingConsent: z.boolean().default(false),
}).strict();

export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("register-ip", clientIp(req), 10, 60 * 60);
  const body = await readJson(req, schema);
  await connectDb();

  // Trade-off: this reveals whether an email has an account. Acceptable while rate-limited; revisit with email verification.
  if (await User.exists({ email: body.email })) {
    throw new ApiError(409, "EMAIL_TAKEN", "An account with this email already exists.", { email: "Already registered" });
  }

  let user;
  try {
    user = await User.create({
      name: body.name,
      email: body.email,
      phone: body.phone,
      language: body.language,
      marketingConsent: body.marketingConsent,
      passwordHash: await hashPassword(body.password),
      role: "customer", // never taken from the request
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new ApiError(409, "EMAIL_TAKEN", "An account with this email already exists.", { email: "Already registered" });
    }
    throw err;
  }

  const { token, expiresAt } = await createSession(req, user._id, "customer");
  await audit(req, user, "auth.register");
  const created = user;
  after(() => sendVerificationEmail(created).catch((e) => console.error("Verification email failed:", e)));
  const res = json({ user: publicUser(user) }, { status: 201 });
  setSessionCookie(res, "customer", token, expiresAt);
  return res;
});

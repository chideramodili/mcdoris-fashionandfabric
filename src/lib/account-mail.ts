import type { Types } from "mongoose";
import { createAuthToken } from "./auth-tokens";
import { getEnv } from "./env";
import { passwordResetMessage, verifyEmailMessage } from "./email/account-templates";
import { sendAccountEmail } from "./notifications";
import { getSettings } from "./settings";

type Person = { _id: Types.ObjectId; email: string; name: string; language: "en" | "es" };

/** Frontend pages that must exist: /verify-email?token=...  and  /reset-password?token=... */
export async function sendVerificationEmail(user: Person): Promise<void> {
  const token = await createAuthToken(user._id, "verify_email");
  const link = `${getEnv().APP_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const shop = (await getSettings()).store;
  await sendAccountEmail("verify_email", user.email, () => verifyEmailMessage(shop, user.language, user.name, link));
}

export async function sendPasswordResetEmail(user: Person): Promise<void> {
  const token = await createAuthToken(user._id, "reset_password");
  const link = `${getEnv().APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const shop = (await getSettings()).store;
  await sendAccountEmail("password_reset", user.email, () => passwordResetMessage(shop, user.language, user.name, link));
}

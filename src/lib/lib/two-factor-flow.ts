import { z } from "zod";
import { decryptSecret, hashRecovery, verifyTotp } from "./two-factor";
import { User, type IUser } from "../models/User";

const six = z.preprocess((v) => (typeof v === "string" ? v.replace(/\s+/g, "") : v), z.string().regex(/^\d{6}$/, "Enter the 6-digit code"));

/** Either an authenticator code or one recovery code, never both and never neither. */
export const secondFactor = z
  .object({ code: six.optional(), recoveryCode: z.string().trim().min(8).max(20).optional() })
  .strict()
  .refine((b) => (b.code === undefined) !== (b.recoveryCode === undefined), "Send either code or recoveryCode");

export const codeOnly = z.object({ code: six }).strict();

export type SecondFactorInput = z.infer<typeof secondFactor>;

/**
 * True if the code is right, and uses it up: an authenticator code works once (the time step is remembered), a recovery code is deleted.
 * Both are claimed with one atomic database update, so two requests can never use the same code.
 */
export async function consumeSecondFactor(user: Pick<IUser, "_id" | "twoFactor">, input: SecondFactorInput, now = new Date()): Promise<boolean> {
  const tf = user.twoFactor;
  if (!tf?.enabled || !tf.secretEnc) return false;
  if (input.recoveryCode !== undefined) {
    const h = hashRecovery(input.recoveryCode);
    const r = await User.updateOne({ _id: user._id, "twoFactor.recoveryHashes": h }, { $pull: { "twoFactor.recoveryHashes": h } });
    return r.modifiedCount === 1;
  }
  const step = verifyTotp(decryptSecret(tf.secretEnc), input.code!, now, tf.lastStep ?? -1);
  if (step === null) return false;
  const r = await User.updateOne(
    { _id: user._id, $or: [{ "twoFactor.lastStep": { $lt: step } }, { "twoFactor.lastStep": { $exists: false } }] },
    { $set: { "twoFactor.lastStep": step } },
  );
  return r.modifiedCount === 1;
}

/**
 * Creates the first owner (admin) account. Run once, from the server's terminal:
 *   OWNER_EMAIL=... OWNER_PASSWORD=... npm run seed:owner
 * The password is read from the environment, never from source code.
 */
import mongoose from "mongoose";
import { z } from "zod";
import { hashPassword } from "../src/lib/password";
import { User } from "../src/models/User";

const schema = z.object({
  MONGODB_URI: z.string().min(1),
  OWNER_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
  OWNER_PASSWORD: z.string().min(12, "OWNER_PASSWORD must be at least 12 characters").max(128),
  OWNER_NAME: z.string().default("Owner"),
});

async function main() {
  const env = schema.parse(process.env);
  await mongoose.connect(env.MONGODB_URI);
  const existing = await User.findOne({ email: env.OWNER_EMAIL });
  if (existing) {
    console.log(`An account for ${env.OWNER_EMAIL} already exists (role: ${existing.role}). Nothing changed.`);
  } else {
    await User.create({
      email: env.OWNER_EMAIL,
      name: env.OWNER_NAME,
      role: "owner",
      emailVerified: true,
      passwordHash: await hashPassword(env.OWNER_PASSWORD),
    });
    console.log(`Owner account created for ${env.OWNER_EMAIL}.`);
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

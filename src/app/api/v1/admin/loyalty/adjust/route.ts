import { z } from "zod";
import type { QueryFilter } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { LoyaltyEntry } from "@/models/LoyaltyEntry";
import { User, type IUser } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    points: z.number().int().refine((n) => n !== 0, "Cannot be zero").refine((n) => Math.abs(n) <= 1_000_000, "Too large"),
    note: z.string().trim().min(3, "Please say why").max(300),
  })
  .strict();

/** Manual correction or goodwill gift for one customer. Positive adds points, negative removes them (never below zero). */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("loyalty.adjust") });
  const { email, points, note } = await readJson(req, schema);
  await connectDb();
  const filter: QueryFilter<IUser> = points < 0 ? { email, role: "customer", loyaltyPoints: { $gte: -points } } : { email, role: "customer" };
  const user = await User.findOneAndUpdate(filter, { $inc: { loyaltyPoints: points } }, { new: true }).lean<IUser>();
  if (!user) {
    const exists = await User.exists({ email, role: "customer" });
    if (!exists) throw new ApiError(404, "NOT_FOUND", "No customer account with that email.");
    throw new ApiError(422, "VALIDATION_ERROR", "The customer does not have that many points.", { points: "More than their balance" });
  }
  await LoyaltyEntry.create({ user: user._id, type: "adjust", points, note, by: actor.email });
  await audit(req, actor, "loyalty.adjust", { entity: "user", entityId: String(user._id), after: { points, note, balance: user.loyaltyPoints } });
  return json({ email: user.email, balance: user.loyaltyPoints });
});

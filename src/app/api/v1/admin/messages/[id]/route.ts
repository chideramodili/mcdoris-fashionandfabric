import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { ContactMessage } from "@/models/ContactMessage";

export const dynamic = "force-dynamic";

/** Mark a message handled (or reopen it). */
export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("messages.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Message not found.");
  const { handled } = await readJson(req, z.object({ handled: z.boolean() }).strict());
  await connectDb();
  const m = await ContactMessage.findByIdAndUpdate(id, handled ? { $set: { handled: true, handledBy: actor.email, handledAt: new Date() } } : { $set: { handled: false }, $unset: { handledBy: 1, handledAt: 1 } }, { new: true });
  if (!m) throw new ApiError(404, "NOT_FOUND", "Message not found.");
  return json({ ok: true, handled: m.handled });
});

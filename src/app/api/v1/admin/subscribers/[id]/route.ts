import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Subscriber } from "@/models/Subscriber";

export const dynamic = "force-dynamic";

/** Erase a subscriber (a person asked to be forgotten). To merely stop emails they use the unsubscribe link. */
export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Subscriber not found.");
  await connectDb();
  const gone = await Subscriber.findByIdAndDelete(id);
  if (!gone) throw new ApiError(404, "NOT_FOUND", "Subscriber not found.");
  await audit(req, actor, "newsletter.subscriber_delete", { entity: "subscriber", entityId: id });
  return json({ ok: true });
});

import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { adminCampaign } from "@/lib/newsletter-schemas";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Campaign, type ICampaign } from "@/models/Campaign";

export const dynamic = "force-dynamic";

/** Stops a campaign that is being sent. Emails already sent cannot be recalled. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  await connectDb();
  const c = await Campaign.findOneAndUpdate({ _id: id, status: "sending" }, { $set: { status: "cancelled", finishedAt: new Date() }, $unset: { lockUntil: 1 } }, { new: true }).lean<ICampaign>();
  if (!c) throw new ApiError(409, "NOT_SENDING", "This campaign is not being sent.");
  await audit(req, actor, "campaign.cancel", { entity: "campaign", entityId: id });
  return json({ campaign: adminCampaign(c) });
});

import { after } from "next/server";
import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { campaignReady, runNewsletterBatches } from "@/lib/newsletter";
import { adminCampaign } from "@/lib/newsletter-schemas";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { Campaign, type ICampaign } from "@/models/Campaign";
import { Subscriber } from "@/models/Subscriber";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Starts sending a draft to every confirmed subscriber. It goes out in small batches (see /jobs/newsletter), so a big list takes a while. Cannot be undone, only cancelled. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  if (!(await getSettings()).newsletter.enabled) throw new ApiError(409, "NEWSLETTER_OFF", "Switch the newsletter on in Settings first.");
  await connectDb();
  const existing = await Campaign.findById(id).lean<ICampaign>();
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  if (!campaignReady(existing)) throw new ApiError(422, "NOT_READY", "Write the English subject and text first.");
  const c = await Campaign.findOneAndUpdate({ _id: id, status: "draft" }, { $set: { status: "sending", startedAt: new Date() } }, { new: true }).lean<ICampaign>();
  if (!c) throw new ApiError(409, "NOT_EDITABLE", "Only a draft can be sent.");
  const audience = await Subscriber.countDocuments({ status: "confirmed" });
  await audit(req, actor, "campaign.send", { entity: "campaign", entityId: id, after: { audience } });
  after(() => runNewsletterBatches().catch((e) => console.error("Newsletter batch failed:", e)));
  return json({ campaign: adminCampaign(c), audience }, { status: 202 });
});

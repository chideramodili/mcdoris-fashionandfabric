import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { campaignReady, sendCampaignTest } from "@/lib/newsletter";
import { campaignTest } from "@/lib/newsletter-schemas";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { Campaign, type ICampaign } from "@/models/Campaign";

export const dynamic = "force-dynamic";

/** Sends one test copy to yourself (or to another address you type). Body: { email?, language? }. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  const body = await readJson(req, campaignTest);
  await connectDb();
  const c = await Campaign.findById(id).lean<ICampaign>();
  if (!c) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  if (!campaignReady(c)) throw new ApiError(422, "NOT_READY", "Write the English subject and text first.");
  const r = await sendCampaignTest(c, body.email ?? actor.email, body.language);
  if (!r.ok) throw new ApiError(502, "EMAIL_FAILED", "The test email could not be sent.");
  return json({ ok: true, sentTo: body.email ?? actor.email });
});

import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { json, readJson, route } from "@/lib/errors";
import { adminCampaign, campaignCreate } from "@/lib/newsletter-schemas";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Campaign, type ICampaign } from "@/models/Campaign";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("newsletter.read") });
  await connectDb();
  const list = await Campaign.find().sort({ createdAt: -1 }).limit(200).lean<ICampaign[]>();
  return json({ campaigns: list.map(adminCampaign) });
});

/** New draft. Nothing is sent until you call  POST /admin/campaigns/:id/send. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.write") });
  const body = await readJson(req, campaignCreate);
  await connectDb();
  const created = await Campaign.create({ subject: body.subject, body: body.body, createdBy: actor.email });
  await audit(req, actor, "campaign.create", { entity: "campaign", entityId: String(created._id) });
  return json({ campaign: adminCampaign(created.toObject()) }, { status: 201 });
});

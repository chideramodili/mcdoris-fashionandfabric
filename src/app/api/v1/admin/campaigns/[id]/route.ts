import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { adminCampaign, campaignUpdate } from "@/lib/newsletter-schemas";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Campaign, type ICampaign } from "@/models/Campaign";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const idOr404 = async (ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  return id;
};

export const GET = route<Ctx>(async (req, ctx) => {
  await requireStaff(req, { roles: rolesFor("newsletter.read") });
  const id = await idOr404(ctx);
  await connectDb();
  const c = await Campaign.findById(id).lean<ICampaign>();
  if (!c) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  return json({ campaign: adminCampaign(c) });
});

/** Edit a draft. Once sending has started the text is locked. Send only the languages you want to change; a sent language replaces the saved one. */
export const PATCH = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.write") });
  const id = await idOr404(ctx);
  const body = await readJson(req, campaignUpdate);
  await connectDb();
  const set: Record<string, string> = {};
  for (const f of ["subject", "body"] as const) for (const l of ["en", "es"] as const) if (body[f]?.[l] !== undefined) set[`${f}.${l}`] = body[f]![l]!;
  const c = await Campaign.findOneAndUpdate({ _id: id, status: "draft" }, { $set: set }, { new: true }).lean<ICampaign>();
  if (!c) {
    if (await Campaign.exists({ _id: id })) throw new ApiError(409, "NOT_EDITABLE", "Only a draft can be edited.");
    throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  }
  await audit(req, actor, "campaign.update", { entity: "campaign", entityId: id });
  return json({ campaign: adminCampaign(c) });
});

/** Delete a draft or a finished campaign. A campaign that is being sent must be cancelled first. */
export const DELETE = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("newsletter.write") });
  const id = await idOr404(ctx);
  await connectDb();
  const gone = await Campaign.findOneAndDelete({ _id: id, status: { $ne: "sending" } });
  if (!gone) {
    if (await Campaign.exists({ _id: id })) throw new ApiError(409, "NOT_DELETABLE", "Cancel the sending first.");
    throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
  }
  await audit(req, actor, "campaign.delete", { entity: "campaign", entityId: id });
  return json({ ok: true });
});

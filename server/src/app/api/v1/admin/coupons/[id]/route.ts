import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { couponUpdate } from "@/lib/coupon-schemas";
import { adminCoupon } from "@/lib/coupon-serializers";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { Coupon } from "@/models/Coupon";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const notFound = () => new ApiError(404, "NOT_FOUND", "Coupon not found.");

export const GET = route<Ctx>(async (req, ctx) => {
  await requireStaff(req, { roles: rolesFor("coupons.read") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound();
  await connectDb();
  const c = await Coupon.findById(id);
  if (!c) throw notFound();
  return json({ coupon: adminCoupon(c.toObject()) });
});

export const PATCH = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("coupons.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound();
  const body = await readJson(req, couponUpdate);
  await connectDb();
  const c = await Coupon.findById(id);
  if (!c) throw notFound();
  const before = adminCoupon(c.toObject());

  if (body.percentOff != null && c.type !== "percent") throw new ApiError(422, "VALIDATION_ERROR", "Not a percent coupon.", { percentOff: "Not allowed" });
  if (body.amountOffCents != null && c.type !== "fixed") throw new ApiError(422, "VALIDATION_ERROR", "Not a fixed-amount coupon.", { amountOffCents: "Not allowed" });
  if (body.maxDiscountCents != null && c.type !== "percent") throw new ApiError(422, "VALIDATION_ERROR", "Not a percent coupon.", { maxDiscountCents: "Not allowed" });

  for (const [k, v] of Object.entries(body)) {
    if (v === undefined) continue;
    if (k === "startsAt" || k === "endsAt") c.set(k, v ? new Date(v as string) : undefined);
    else c.set(k, v === null ? undefined : v);
  }
  if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) throw new ApiError(422, "VALIDATION_ERROR", "Some fields are invalid.", { endsAt: "Must be after the start date" });
  if (c.maxUses != null && c.maxUses < c.usedCount) throw new ApiError(422, "VALIDATION_ERROR", `Already used ${c.usedCount} times.`, { maxUses: "Cannot be lower than the times already used" });
  await c.save();
  await audit(req, actor, "coupon.update", { entity: "coupon", entityId: c.code, before, after: adminCoupon(c.toObject()) });
  return json({ coupon: adminCoupon(c.toObject()) });
});

/** Only a coupon that was never used can be deleted. Otherwise switch it off with PATCH { active: false } and keep the history. */
export const DELETE = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("coupons.write") });
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound();
  await connectDb();
  const c = await Coupon.findById(id);
  if (!c) throw notFound();
  if (c.usedCount > 0) throw new ApiError(409, "IN_USE", "This coupon has been used. Switch it off instead of deleting it.");
  await c.deleteOne();
  await audit(req, actor, "coupon.delete", { entity: "coupon", entityId: c.code });
  return json({ ok: true });
});

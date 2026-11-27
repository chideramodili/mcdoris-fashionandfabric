import { assertCsrf } from "@/lib/csrf";
import { couponCreate } from "@/lib/coupon-schemas";
import { adminCoupon } from "@/lib/coupon-serializers";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { dropNulls } from "@/lib/util";
import { audit } from "@/lib/audit";
import { Coupon, type ICoupon } from "@/models/Coupon";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("coupons.read") });
  await connectDb();
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const list = await Coupon.find(q ? { code: { $regex: `^${q}` } } : {}).sort({ createdAt: -1 }).limit(200).lean<ICoupon[]>();
  return json({ coupons: list.map(adminCoupon) });
});

export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("coupons.write") });
  const body = await readJson(req, couponCreate);
  await connectDb();
  if (await Coupon.exists({ code: body.code })) throw new ApiError(409, "DUPLICATE", "A coupon with this code already exists.", { code: "Already in use" });
  const created = await Coupon.create({
    ...dropNulls(body),
    startsAt: body.startsAt ? new Date(body.startsAt) : undefined,
    endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
    createdBy: actor.email,
  });
  await audit(req, actor, "coupon.create", { entity: "coupon", entityId: created.code, after: adminCoupon(created.toObject()) });
  return json({ coupon: adminCoupon(created.toObject()) }, { status: 201 });
});

import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { Wishlist } from "@/models/Wishlist";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ productId: string }> };

export const DELETE = route<Ctx>(async (req, ctx) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const { productId } = await ctx.params;
  if (isValidObjectId(productId)) {
    await connectDb();
    await Wishlist.updateOne({ user: user._id }, { $pull: { items: { product: productId } } });
  }
  return json({ ok: true });
});

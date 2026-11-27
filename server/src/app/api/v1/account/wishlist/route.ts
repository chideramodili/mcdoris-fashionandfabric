import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { assertCsrf } from "@/lib/csrf";
import { parseLang } from "@/lib/catalogue";
import { connectDb } from "@/lib/db";
import { ApiError, json, readJson, route } from "@/lib/errors";
import { productCard } from "@/lib/product-serializers";
import { requireUser } from "@/lib/session";
import { Product } from "@/models/Product";
import { Wishlist } from "@/models/Wishlist";

export const dynamic = "force-dynamic";
const MAX_WISHLIST = 200;

export const GET = route(async (req) => {
  const user = await requireUser(req);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const wl = await Wishlist.findOne({ user: user._id }).lean();
  const ids = (wl?.items ?? []).map((i) => i.product);
  const products = ids.length ? await Product.find({ _id: { $in: ids }, status: "published" }).lean() : [];
  const byId = new Map(products.map((p) => [String(p._id), p]));
  // Newest first; products that were unpublished or deleted simply drop out of the view.
  const ordered = [...(wl?.items ?? [])].sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
  const items = ordered.flatMap((i) => {
    const p = byId.get(String(i.product));
    return p ? [{ addedAt: i.addedAt.toISOString(), product: productCard(p, lang) }] : [];
  });
  return json({ items, count: items.length });
});

const schema = z.object({ productId: z.string() }).strict();

/** Adding the same product twice is fine; it stays in the list once. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const { productId } = await readJson(req, schema);
  if (!isValidObjectId(productId)) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  await connectDb();
  const product = await Product.exists({ _id: productId, status: "published" });
  if (!product) throw new ApiError(404, "NOT_FOUND", "Product not found.");
  const existing = await Wishlist.findOne({ user: user._id }, { items: 1 }).lean();
  if ((existing?.items.length ?? 0) >= MAX_WISHLIST && !existing?.items.some((i) => String(i.product) === productId)) {
    throw new ApiError(409, "LIMIT_REACHED", `Your wishlist can hold up to ${MAX_WISHLIST} items.`);
  }
  await Wishlist.updateOne({ user: user._id }, { $setOnInsert: { user: user._id } }, { upsert: true }).catch((e) => {
    if (e?.code !== 11000) throw e; // two tabs creating the list at once: it exists now, carry on
  });
  await Wishlist.updateOne({ user: user._id, "items.product": { $ne: productId } }, { $push: { items: { product: productId, addedAt: new Date() } } });
  return json({ ok: true }, { status: 201 });
});

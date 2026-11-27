import { Types } from "mongoose";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { parseLang } from "@/lib/catalogue";
import { json, readJson, route } from "@/lib/errors";
import { productCard } from "@/lib/product-serializers";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

const schema = z.object({ ids: z.array(z.string().refine((v) => Types.ObjectId.isValid(v))).max(24) });

/** For "recently viewed" and "compare": the browser keeps the id list, we return fresh cards. Order is preserved. */
export const POST = route(async (req) => {
  const { ids } = await readJson(req, schema);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const found = await Product.find({ _id: { $in: ids }, status: "published" }).lean();
  const byId = new Map(found.map((p) => [String(p._id), p]));
  const items = ids.flatMap((id) => {
    const p = byId.get(id);
    return p ? [productCard(p, lang)] : [];
  });
  return json({ items });
});

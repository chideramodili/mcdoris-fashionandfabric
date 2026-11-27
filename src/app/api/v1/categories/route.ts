import { connectDb } from "@/lib/db";
import { buildTree, parseLang } from "@/lib/catalogue";
import { json, route } from "@/lib/errors";
import { Category } from "@/models/Category";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const rows = await Category.find({ active: true }).lean();
  return json(buildTree(rows, lang));
});

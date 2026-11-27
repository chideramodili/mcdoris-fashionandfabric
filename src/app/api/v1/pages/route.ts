import { parseLang, pick } from "@/lib/catalogue";
import { visibleFilter } from "@/lib/content";
import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { Content, type IContent } from "@/models/Content";

export const dynamic = "force-dynamic";

/** Titles and addresses of the information pages, for the footer menu. */
export const GET = route(async (req) => {
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const list = await Content.find({ kind: "page", ...visibleFilter() }).sort({ sortOrder: 1 }).lean<IContent[]>();
  return json({ pages: list.map((c) => ({ slug: c.key, title: pick(c.data.title as { en?: string; es?: string }, lang) })) });
});

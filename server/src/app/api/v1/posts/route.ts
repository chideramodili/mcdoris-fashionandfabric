import { parseLang } from "@/lib/catalogue";
import { publicContent, visibleFilter } from "@/lib/content";
import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { Content, type IContent } from "@/models/Content";

export const dynamic = "force-dynamic";

/** Blog list, newest first: /posts?page=1&limit=12&tag=care&lang=es. Posts come without their full text (use /posts/:slug). */
export const GET = route(async (req) => {
  const q = req.nextUrl.searchParams;
  const lang = parseLang(q.get("lang"));
  const page = Math.max(1, Number.parseInt(q.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(q.get("limit") ?? "12", 10) || 12));
  const tag = (q.get("tag") ?? "").trim().toLowerCase().slice(0, 30);
  await connectDb();
  const all = await Content.find({ kind: "post", ...(tag ? { "data.tags": tag } : {}), ...visibleFilter() }).limit(500).lean<IContent[]>();
  const when = (c: IContent) => (c.startsAt ?? c.createdAt).getTime();
  all.sort((a, b) => when(b) - when(a));
  const items = all.slice((page - 1) * limit, page * limit).map((c) => {
    const { body: _body, ...rest } = publicContent(c, lang) as Record<string, unknown>;
    return rest;
  });
  return json({ items, page, limit, total: all.length });
});

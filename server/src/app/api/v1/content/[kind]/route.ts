import { parseLang } from "@/lib/catalogue";
import { isKind, publicContent, visibleFilter } from "@/lib/content";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { Content, type IContent } from "@/models/Content";

export const dynamic = "force-dynamic";

/**
 * Public lists: /content/faq, /content/banner (?placement=home_hero|announcement|promo), /content/gallery (?group=),
 * /content/job (open hiring adverts; empty when none are switched on).
 */
export const GET = route(async (req, ctx: { params: Promise<{ kind: string }> }) => {
  const { kind } = await ctx.params;
  if (!isKind(kind) || kind === "page" || kind === "post") throw new ApiError(404, "NOT_FOUND", "Not found.");
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const filter: Record<string, unknown> = { kind, ...visibleFilter() };
  const placement = req.nextUrl.searchParams.get("placement");
  if (kind === "banner" && placement) filter["data.placement"] = placement;
  const group = req.nextUrl.searchParams.get("group");
  if ((kind === "gallery" || kind === "faq") && group) filter["data.group"] = group;
  const list = await Content.find(filter).sort({ sortOrder: 1, createdAt: -1 }).limit(200).lean<IContent[]>();
  // A hiring advert disappears by itself after its closing date.
  const now = Date.now();
  const items = list.filter((c) => kind !== "job" || !c.data.closesAt || Date.parse(String(c.data.closesAt)) >= now);
  return json({ items: items.map((c) => publicContent(c, lang)) });
});

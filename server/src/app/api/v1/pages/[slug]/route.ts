import { parseLang } from "@/lib/catalogue";
import { publicContent, visibleFilter } from "@/lib/content";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { Content, type IContent } from "@/models/Content";

export const dynamic = "force-dynamic";

/** One information page (about, shipping, returns, terms, privacy ...). `body` is Markdown: render it with a sanitising Markdown component. */
export const GET = route(async (req, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const page = await Content.findOne({ kind: "page", key: slug.toLowerCase(), ...visibleFilter() }).lean<IContent>();
  if (!page) throw new ApiError(404, "NOT_FOUND", "Page not found.");
  return json({ page: publicContent(page, lang) });
});

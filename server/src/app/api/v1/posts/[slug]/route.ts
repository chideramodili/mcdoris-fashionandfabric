import { parseLang } from "@/lib/catalogue";
import { publicContent, visibleFilter } from "@/lib/content";
import { connectDb } from "@/lib/db";
import { ApiError, json, route } from "@/lib/errors";
import { Content, type IContent } from "@/models/Content";

export const dynamic = "force-dynamic";

/** One blog post with its full text. `body` is Markdown: render it with a sanitising Markdown component. */
export const GET = route(async (req, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();
  const post = await Content.findOne({ kind: "post", key: slug.toLowerCase(), ...visibleFilter() }).lean<IContent>();
  if (!post) throw new ApiError(404, "NOT_FOUND", "Post not found.");
  return json({ post: publicContent(post, lang) });
});

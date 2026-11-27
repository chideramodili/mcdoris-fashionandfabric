import { parseLang } from "@/lib/catalogue";
import { cartResponse, loadCart } from "@/lib/cart";
import { route } from "@/lib/errors";

export const dynamic = "force-dynamic";

/** Current cart with server-calculated totals. An empty cart is returned (and nothing is created) if there is none yet. */
export const GET = route(async (req) => {
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  const { cart } = await loadCart(req, false);
  return cartResponse(cart, lang);
});

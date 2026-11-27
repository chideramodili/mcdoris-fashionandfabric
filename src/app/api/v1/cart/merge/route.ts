import { assertCsrf } from "@/lib/csrf";
import { parseLang } from "@/lib/catalogue";
import { cartResponse, clearCartCookie, guestCartFromRequest, MAX_CART_LINES, touch } from "@/lib/cart";
import { mergeCartItems } from "@/lib/cart-merge";
import { connectDb } from "@/lib/db";
import { route } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { Cart } from "@/models/Cart";

export const dynamic = "force-dynamic";

/**
 * Call right after a customer signs in or registers. Moves what they put in the cart as a guest into their account cart,
 * then removes the guest cart and its cookie. Safe to call when there is nothing to merge.
 */
export const POST = route(async (req) => {
  assertCsrf(req);
  const user = await requireUser(req);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await connectDb();

  const guest = await guestCartFromRequest(req);
  let mine = await Cart.findOne({ user: user._id });

  if (guest && guest.items.length) {
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    if (!mine) mine = await Cart.create({ user: user._id, items: [], expiresAt });
    const { items } = mergeCartItems(
      mine.items.map((i) => i.toObject()),
      guest.items.map((i) => i.toObject()),
      MAX_CART_LINES,
    );
    mine.set("items", items);
    if (!mine.couponCode && guest.couponCode) mine.couponCode = guest.couponCode;
    touch(mine);
    await mine.save();
  }
  if (guest) await Cart.deleteOne({ _id: guest._id });

  const res = await cartResponse(mine, lang);
  clearCartCookie(res);
  return res;
});

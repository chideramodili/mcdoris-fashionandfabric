import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { objectId } from "@/lib/admin-schemas";
import { parseLang } from "@/lib/catalogue";
import { cartResponse, loadCart, touch } from "@/lib/cart";
import { ApiError, readJson, route } from "@/lib/errors";
import { availableFor, checkQuantity, roundQty, unitPriceCents } from "@/lib/pricing";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ itemId: string }> };

const patchSchema = z.object({ quantity: z.number().positive().max(10000) }).strict();

async function loadLine(req: Parameters<typeof loadCart>[0], itemId: string) {
  const idCheck = objectId.safeParse(itemId);
  const { cart } = await loadCart(req, false);
  const item = idCheck.success ? cart?.items.id(itemId) : null;
  if (!cart || !item) throw new ApiError(404, "NOT_FOUND", "That item is not in your cart.");
  return { cart, item };
}

export const PATCH = route(async (req, ctx: Ctx) => {
  assertCsrf(req);
  await rateLimit("cart-write", clientIp(req), 120, 10 * 60);
  const { itemId } = await ctx.params;
  const body = await readJson(req, patchSchema);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  const { cart, item } = await loadLine(req, itemId);

  const product = await Product.findOne({ _id: item.product, status: "published" }).lean();
  if (!product) throw new ApiError(409, "UNAVAILABLE", "This item is no longer available. Please remove it.");

  const qty = roundQty(body.quantity);
  const qtyError = checkQuantity(qty, product.minQuantity, product.quantityStep);
  if (qtyError) throw new ApiError(422, "VALIDATION_ERROR", qtyError, { quantity: qtyError });

  const available = availableFor(product, item.variantId ? String(item.variantId) : null);
  if (available !== null && qty > available) {
    throw new ApiError(409, "OUT_OF_STOCK", available <= 0 ? "Sorry, this item is out of stock." : `Only ${available} available.`, { quantity: `Only ${available} available` });
  }

  const variant = item.variantId ? product.variants?.find((v) => String(v._id) === String(item.variantId)) : undefined;
  item.quantity = qty;
  item.unitPriceCentsAtAdd = unitPriceCents(product, variant);
  touch(cart);
  await cart.save();
  return cartResponse(cart, lang);
});

export const DELETE = route(async (req, ctx: Ctx) => {
  assertCsrf(req);
  await rateLimit("cart-write", clientIp(req), 120, 10 * 60);
  const { itemId } = await ctx.params;
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  const { cart } = await loadLine(req, itemId);
  cart.items.pull({ _id: itemId });
  touch(cart);
  await cart.save();
  return cartResponse(cart, lang);
});

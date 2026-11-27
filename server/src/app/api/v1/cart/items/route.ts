import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { objectId } from "@/lib/admin-schemas";
import { parseLang } from "@/lib/catalogue";
import { MAX_CART_LINES, cartResponse, loadCart, touch } from "@/lib/cart";
import { ApiError, readJson, route } from "@/lib/errors";
import { roundQty, availableFor, checkQuantity, unitPriceCents } from "@/lib/pricing";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    productId: objectId,
    variantId: objectId.optional(),
    quantity: z.number().positive().max(10000),
  })
  .strict();

export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("cart-write", clientIp(req), 120, 10 * 60);
  const body = await readJson(req, schema);
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));

  const { cart, newToken } = await loadCart(req, true);
  if (!cart) throw new ApiError(500, "INTERNAL_ERROR", "Could not create cart.");

  const product = await Product.findOne({ _id: body.productId, status: "published" }).lean();
  if (!product) throw new ApiError(404, "NOT_FOUND", "This product is not available.");

  const hasVariants = (product.variants?.length ?? 0) > 0;
  if (hasVariants && !body.variantId) throw new ApiError(422, "VALIDATION_ERROR", "Please choose an option.", { variantId: "Required" });
  if (!hasVariants && body.variantId) throw new ApiError(422, "VALIDATION_ERROR", "This product has no options.", { variantId: "Not allowed" });
  const variant = body.variantId ? product.variants?.find((v) => String(v._id) === body.variantId) : undefined;
  if (body.variantId && !variant) throw new ApiError(422, "VALIDATION_ERROR", "That option does not exist.", { variantId: "Not found" });

  const existing = cart.items.find((i) => String(i.product) === body.productId && String(i.variantId ?? "") === String(body.variantId ?? ""));
  const newQty = roundQty((existing?.quantity ?? 0) + body.quantity);

  const qtyError = checkQuantity(newQty, product.minQuantity, product.quantityStep);
  if (qtyError) throw new ApiError(422, "VALIDATION_ERROR", qtyError, { quantity: qtyError });

  const available = availableFor(product, body.variantId ?? null);
  if (available !== null && newQty > available) {
    throw new ApiError(409, "OUT_OF_STOCK", available <= 0 ? "Sorry, this item is out of stock." : `Only ${available} available.`, { quantity: `Only ${available} available` });
  }

  const unit = unitPriceCents(product, variant);
  if (existing) {
    existing.quantity = newQty;
    existing.unitPriceCentsAtAdd = unit;
  } else {
    if (cart.items.length >= MAX_CART_LINES) throw new ApiError(422, "CART_FULL", "Your cart is full.");
    cart.items.push({ product: product._id, variantId: body.variantId, quantity: newQty, unitPriceCentsAtAdd: unit });
  }
  touch(cart);
  await cart.save();
  return cartResponse(cart, lang, { newToken, status: 201 });
});

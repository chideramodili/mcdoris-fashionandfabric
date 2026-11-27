import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { connectDb } from "./db";
import { isProd } from "./env";
import { json } from "./errors";
import { lineTotal } from "./money";
import { availableFor, unitPriceCents } from "./pricing";
import { pick, type Lang } from "./catalogue";
import { getSessionUser } from "./session";
import { couponDiscount, couponProblem } from "./coupons";
import { Cart } from "../models/Cart";
import { Coupon } from "../models/Coupon";
import { Product } from "../models/Product";

const CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const cartCookieName = () => (isProd() ? "__Host-md_cart" : "md_cart");
const usd = (amount: number) => ({ amount, currency: "USD" as const });

export const MAX_CART_LINES = 50;

/**
 * Finds the cart for this request: the signed-in customer's cart, or the guest cart from the cookie.
 * With create=true a missing cart is created, and `newToken` is returned so the caller can set the cookie.
 */
export async function loadCart(req: NextRequest, create: boolean) {
  await connectDb();
  const user = await getSessionUser(req, "customer");
  const expiresAt = new Date(Date.now() + CART_TTL_MS);

  if (user) {
    let cart = await Cart.findOne({ user: user._id });
    if (!cart && create) cart = await Cart.create({ user: user._id, items: [], expiresAt });
    return { cart, newToken: undefined as string | undefined };
  }

  const token = req.cookies.get(cartCookieName())?.value;
  let cart = token ? await Cart.findOne({ tokenHash: sha256(token), user: { $exists: false } }) : null;
  let newToken: string | undefined;
  if (!cart && create) {
    newToken = randomBytes(32).toString("base64url");
    cart = await Cart.create({ tokenHash: sha256(newToken), items: [], expiresAt });
  }
  return { cart, newToken };
}

/** The guest cart named by the cookie (never a signed-in customer's cart). */
export async function guestCartFromRequest(req: NextRequest) {
  const token = req.cookies.get(cartCookieName())?.value;
  if (!token) return null;
  await connectDb();
  return Cart.findOne({ tokenHash: sha256(token), user: { $exists: false } });
}

export function clearCartCookie(res: NextResponse): void {
  res.cookies.set(cartCookieName(), "", { httpOnly: true, secure: isProd(), sameSite: "lax", path: "/", maxAge: 0 });
}

export function setCartCookie(res: NextResponse, token: string): void {
  res.cookies.set(cartCookieName(), token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: CART_TTL_MS / 1000,
  });
}

export function touch(cart: { expiresAt: Date }): void {
  cart.expiresAt = new Date(Date.now() + CART_TTL_MS);
}

type CartLike = { couponCode?: string | null; items: { _id: unknown; product: unknown; variantId?: unknown; quantity: number; unitPriceCentsAtAdd: number }[] } | null;

/** Builds the cart shape from API_CONTRACT.md. Every price here is recalculated from the current catalogue. */
export async function serializeCart(cart: CartLike, lang: Lang) {
  const items = cart?.items ?? [];
  const products = items.length ? await Product.find({ _id: { $in: items.map((i) => String(i.product)) } }).lean() : [];
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = [];
  const warnings: { itemId: string; code: "PRICE_CHANGED" | "LOW_STOCK" | "UNAVAILABLE" | "COUPON_INVALID"; message: string }[] = [];
  let subtotal = 0;

  for (const item of items) {
    const itemId = String(item._id);
    const p = byId.get(String(item.product));

    if (!p || p.status !== "published") {
      warnings.push({ itemId, code: "UNAVAILABLE", message: "This item is no longer available. Please remove it." });
      lines.push({
        id: itemId,
        product: { id: String(item.product), name: p ? pick(p.name, lang) : "Unavailable item", image: p?.images?.[0]?.url ?? null, slug: p?.slug ?? null },
        variant: null,
        quantity: item.quantity,
        unitPrice: usd(item.unitPriceCentsAtAdd),
        lineTotal: usd(0),
        availability: "out_of_stock",
      });
      continue;
    }

    const variant = item.variantId ? p.variants?.find((v) => String(v._id) === String(item.variantId)) : undefined;
    const hasVariants = (p.variants?.length ?? 0) > 0;
    const variantGone = hasVariants && !variant;
    const unit = unitPriceCents(p, variant);
    const available = variantGone ? 0 : availableFor(p, item.variantId ? String(item.variantId) : null);

    let availability: string = p.stockMode === "ready_stock" ? "in_stock" : p.stockMode;
    if (variantGone) {
      warnings.push({ itemId, code: "UNAVAILABLE", message: "This option is no longer available. Please remove it." });
      availability = "out_of_stock";
    } else {
      if (available !== null && available <= 0) {
        warnings.push({ itemId, code: "UNAVAILABLE", message: "Sorry, this item is out of stock." });
        availability = "out_of_stock";
      } else if (available !== null && item.quantity > available) {
        warnings.push({ itemId, code: "LOW_STOCK", message: `Only ${available} available. Please lower the quantity.` });
        availability = "low_stock";
      }
      if (unit !== item.unitPriceCentsAtAdd) {
        warnings.push({ itemId, code: "PRICE_CHANGED", message: "The price of this item has changed since you added it." });
      }
    }

    const total = variantGone || (available !== null && available <= 0) ? 0 : lineTotal(unit, item.quantity);
    subtotal += total;
    lines.push({
      id: itemId,
      product: { id: String(p._id), name: pick(p.name, lang), image: variant?.image ?? p.images?.[0]?.url ?? null, slug: p.slug },
      variant: variant ? { id: String(variant._id), options: variant.options } : null,
      quantity: item.quantity,
      unitPrice: usd(unit),
      lineTotal: usd(total),
      soldBy: p.soldBy,
      unitLabel: pick(p.unitLabel, lang) || null,
      availability,
    });
  }

  let coupon: { code: string; type: string; freeShipping: boolean; discount: ReturnType<typeof usd> } | null = null;
  let discount = 0;
  if (cart?.couponCode) {
    const c = await Coupon.findOne({ code: cart.couponCode }).lean();
    const problem = c ? couponProblem(c, { now: new Date(), subtotalCents: subtotal }) : "This code is not valid.";
    if (c && !problem) {
      const r = couponDiscount(c, subtotal);
      discount = r.discountCents;
      coupon = { code: c.code, type: c.type, freeShipping: r.freeShipping, discount: usd(r.discountCents) };
    } else {
      warnings.push({ itemId: "coupon", code: "COUPON_INVALID", message: problem ?? "This code is not valid." });
    }
  }

  return {
    items: lines,
    itemCount: lines.length,
    totals: {
      subtotal: usd(subtotal),
      discount: usd(discount), // coupon discount on products; loyalty points are chosen at checkout
      loyaltyDiscount: usd(0),
      shipping: null, // known only once an address is chosen (checkout)
      tax: null,
      total: usd(subtotal - discount),
    },
    coupon,
    warnings,
  };
}

export async function cartResponse(cart: CartLike, lang: Lang, opts: { newToken?: string; status?: number } = {}) {
  const res = json(await serializeCart(cart, lang), { status: opts.status ?? 200 });
  if (opts.newToken) setCartCookie(res, opts.newToken);
  return res;
}

"use client";

import Link from "next/link";
import { useCart } from "../context/CartContext";
import { CURRENCY } from "../lib/settings";

export default function CartPage() {
  const { items, loaded, subtotal, removeItem, changeQuantity } = useCart();

  if (!loaded) return null;

  return (
    <main className="mx-auto max-w-7xl px-6 pb-16">
      <h1 className="text-center text-4xl">Shopping Cart</h1>
      <p className="mt-2 text-center text-sm text-muted">
        <Link href="/">Home</Link> › Your Shopping Cart
      </p>

      {items.length === 0 ? (
        <div className="mt-12 text-center">
          <p className="text-muted">Your cart is empty.</p>
          <Link
            href="/shop"
            className="mt-6 inline-block bg-lemon px-8 py-3 font-semibold"
          >
            Continue shopping
          </Link>
        </div>
      ) : (
        <>
          {/* Column titles. Only on bigger screens. */}
          <div className="mt-10 hidden grid-cols-[3fr_1fr_1fr_1fr] border-b border-line pb-3 font-heading font-bold md:grid">
            <span>Product</span>
            <span>Price</span>
            <span>Quantity</span>
            <span className="text-right">Total</span>
          </div>

          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li
                key={item.key}
                className="grid grid-cols-[auto_1fr] items-center gap-4 py-5 md:grid-cols-[3fr_1fr_1fr_1fr]"
              >
                <div className="flex gap-4 md:col-span-1">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-28 w-24 shrink-0 object-cover"
                    />
                  ) : (
                    <div className="h-28 w-24 shrink-0 bg-gray-200" />
                  )}
                  <div className="hidden md:block">
                    <p className="font-heading font-bold">{item.name}</p>
                    <p className="text-sm text-muted">Size: {item.size}</p>
                    <button
                      onClick={() => removeItem(item.key)}
                      className="mt-2 text-xs text-muted underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {/* Phone layout: name and details beside the picture */}
                <div className="md:hidden">
                  <p className="font-heading font-bold">{item.name}</p>
                  <p className="text-sm text-muted">Size: {item.size}</p>
                  <p className="mt-1 text-sm">
                    {CURRENCY}
                    {item.price.toLocaleString()}
                  </p>
                </div>

                <p className="hidden md:block">
                  {CURRENCY}
                  {item.price.toLocaleString()}
                </p>

                <div className="col-span-2 flex items-center justify-between md:col-span-1 md:justify-start">
                  <div className="flex items-center border border-line text-sm">
                    <button
                      onClick={() => changeQuantity(item.key, item.quantity - 1)}
                      className="h-10 w-10"
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <button
                      onClick={() => changeQuantity(item.key, item.quantity + 1)}
                      className="h-10 w-10"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => removeItem(item.key)}
                    className="text-xs text-muted underline md:hidden"
                  >
                    Remove
                  </button>
                </div>

                <p className="hidden text-right font-semibold md:block">
                  {CURRENCY}
                  {(item.price * item.quantity).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-8 ml-auto max-w-sm border-t border-line pt-6">
            <div className="flex justify-between font-heading text-xl font-bold">
              <span>Subtotal</span>
              <span>
                {CURRENCY}
                {subtotal.toLocaleString()}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              Shipping and discount codes are added at checkout.
            </p>
            <Link
              href="/checkout"
              className="mt-5 block bg-lemon py-3 text-center font-semibold"
            >
              Checkout
            </Link>
            <Link
              href="/shop"
              className="mt-3 block text-center text-sm underline"
            >
              Continue shopping
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
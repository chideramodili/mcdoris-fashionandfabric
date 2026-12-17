"use client";

import Link from "next/link";
import { useCart } from "../context/CartContext";
import { CURRENCY } from "../lib/settings";

export default function MiniCart() {
  const { items, isOpen, closeCart, subtotal, removeItem, changeQuantity } =
    useCart();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Dark background. Clicking it closes the cart. */}
      <button
        onClick={closeCart}
        aria-label="Close cart"
        className="absolute inset-0 bg-black/40"
      />

      <aside className="relative flex h-full w-full max-w-md flex-col bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl">Shopping Cart</h2>
          <button
            onClick={closeCart}
            aria-label="Close cart"
            className="text-2xl leading-none"
          >
            ✕
          </button>
        </div>

        {items.length === 0 ? (
          <p className="mt-10 text-center text-muted">Your cart is empty.</p>
        ) : (
          <ul className="mt-6 flex-1 divide-y divide-line overflow-y-auto">
            {items.map((item) => (
              <li key={item.key} className="flex gap-4 py-4">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-24 w-20 shrink-0 object-cover"
                  />
                ) : (
                  <div className="h-24 w-20 shrink-0 bg-gray-200" />
                )}

                <div className="flex flex-1 flex-col">
                  <p className="font-heading font-bold">{item.name}</p>
                  <p className="text-sm text-muted">Size: {item.size}</p>
                  <p className="mt-1 text-sm">
                    {CURRENCY}
                    {item.price.toLocaleString()}
                  </p>

                  <div className="mt-auto flex items-center justify-between">
                    <div className="flex items-center border border-line text-sm">
                      <button
                        onClick={() =>
                          changeQuantity(item.key, item.quantity - 1)
                        }
                        className="h-8 w-8"
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="w-6 text-center">{item.quantity}</span>
                      <button
                        onClick={() =>
                          changeQuantity(item.key, item.quantity + 1)
                        }
                        className="h-8 w-8"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <button
                      onClick={() => removeItem(item.key)}
                      className="text-xs text-muted underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <div className="border-t border-line pt-4">
            <div className="flex justify-between font-heading text-lg font-bold">
              <span>Subtotal</span>
              <span>
                {CURRENCY}
                {subtotal.toLocaleString()}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Shipping is worked out at checkout.
            </p>

            <Link
              href="/checkout"
              onClick={closeCart}
              className="mt-4 block bg-lemon py-3 text-center font-semibold"
            >
              Checkout
            </Link>
            <Link
              href="/cart"
              onClick={closeCart}
              className="mt-3 block text-center text-sm underline"
            >
              View Cart
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
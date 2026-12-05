"use client";

import Link from "next/link";
import { useCart } from "../context/CartContext";

export default function MiniCart() {
  const { items, isOpen, closeCart, removeItem, changeQuantity, subtotal } = useCart();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={closeCart} />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Your cart</h2>
          <button onClick={closeCart} aria-label="Close cart" className="text-2xl">
            ✕
          </button>
        </div>

        <div className="mt-6 flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <p>Your cart is empty.</p>
          ) : (
            items.map((item) => (
              <div key={item.key} className="flex justify-between border-b py-4">
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-sm text-gray-600">
                    {item.size} / {item.color}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <button onClick={() => changeQuantity(item.key, -1)} className="border px-2">-</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => changeQuantity(item.key, 1)} className="border px-2">+</button>
                  </div>
                  <button onClick={() => removeItem(item.key)} className="mt-2 text-sm text-red-600">
                    Remove
                  </button>
                </div>
                <p>${(item.price * item.quantity).toFixed(2)}</p>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t pt-4">
            <p className="flex justify-between text-lg font-semibold">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </p>
            <Link
              href="/checkout"
              onClick={closeCart}
              className="mt-4 block bg-black py-4 text-center text-white"
            >
              Checkout
            </Link>
            <Link href="/cart" onClick={closeCart} className="mt-3 block text-center underline">
              View Cart
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
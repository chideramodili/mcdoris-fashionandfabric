"use client";

import { useCart } from "../context/CartContext";
import Button from "../components/Button";

export default function CartPage() {
  const { items, removeItem, changeQuantity, subtotal } = useCart();

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-7xl px-6">
        <h1 className="text-3xl font-bold">Your Shopping Cart</h1>
        <p className="mt-4">Your cart is empty.</p>
        <div className="mt-6">
          <Button href="/shop">Continue Shopping</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-6">
      <h1 className="text-3xl font-bold">Your Shopping Cart</h1>

      {items.map((item) => (
        <div key={item.key} className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div>
            <p className="font-semibold">{item.name}</p>
            <p>{item.size} / {item.color}</p>
            <button onClick={() => removeItem(item.key)} className="text-red-600">
              Remove
            </button>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={() => changeQuantity(item.key, -1)} className="border px-3 py-1">-</button>
            <span>{item.quantity}</span>
            <button onClick={() => changeQuantity(item.key, 1)} className="border px-3 py-1">+</button>
          </div>

          <p>${(item.price * item.quantity).toFixed(2)}</p>
        </div>
      ))}

      <p className="mt-6 text-xl font-semibold">Subtotal: ${subtotal.toFixed(2)}</p>
      <div className="mt-6">
        <Button href="/checkout">Checkout</Button>
      </div>
    </main>
  );
}
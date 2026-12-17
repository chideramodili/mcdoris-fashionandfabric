"use client";

import { useCart } from "../context/CartContext";
import { BagIcon } from "./Icons";

export default function CartLink() {
  const { count, openCart } = useCart();

  return (
    <button
      onClick={openCart}
      aria-label={`Open cart, ${count} items`}
      className="relative"
    >
      <BagIcon />
      {count > 0 && (
        <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs text-white">
          {count}
        </span>
      )}
    </button>
  );
}
"use client";

import { useState } from "react";
import { Product } from "../types/product";
import { useCart } from "../context/CartContext";

export default function AddToCart({ product }: { product: Product }) {
  const { addItem, openCart } = useCart();
  const [size, setSize] = useState(product.sizes[0]);
  const [color, setColor] = useState(product.colors[0]);
  const [quantity, setQuantity] = useState(1);

  function handleAdd() {
    addItem({
      key: `${product.id}-${size}-${color}`,
      productId: product.id,
      name: product.name,
      price: product.price,
      size,
      color,
      quantity,
    });
    openCart();
  }

  return (
    <div className="mt-6">
      <p className="font-semibold">Size: {size}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {product.sizes.map((s) => (
          <button
            key={s}
            onClick={() => setSize(s)}
            className={`border px-4 py-2 ${size === s ? "bg-black text-white" : ""}`}
          >
            {s}
          </button>
        ))}
      </div>

      <p className="mt-4 font-semibold">Color: {color}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {product.colors.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={`border px-4 py-2 ${color === c ? "bg-black text-white" : ""}`}
          >
            {c}
          </button>
        ))}
      </div>

      <p className="mt-4 font-semibold">Quantity</p>
      <div className="mt-2 flex items-center gap-4">
        <button
          onClick={() => setQuantity(Math.max(1, quantity - 1))}
          className="border px-4 py-2"
        >
          -
        </button>
        <span>{quantity}</span>
        <button
          onClick={() => setQuantity(quantity + 1)}
          className="border px-4 py-2"
        >
          +
        </button>
      </div>

      <button
        onClick={handleAdd}
        disabled={product.soldOut}
        className="mt-6 bg-black px-8 py-4 text-white disabled:bg-gray-400"
      >
        {product.soldOut ? "Sold out" : "Add to cart"}
      </button>
    </div>
  );
}
"use client";

import { useState } from "react";
import { Product } from "../types/product";
import { useCart } from "../context/CartContext";

export default function AddToCart({ product }: { product: Product }) {
  const { addItem, openCart } = useCart();
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const [quantity, setQuantity] = useState(1);

  function handleAdd() {
    addItem({
      productId: product.id,
      name: product.name,
      price: product.price,
      size,
      quantity,
      image: product.image,
    });
    setQuantity(1);
    openCart();
  }

  return (
    <div className="mt-6">
      <p className="font-heading font-bold">Size: {size}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {product.sizes.map((s) => (
          <button
            key={s}
            onClick={() => setSize(s)}
            className={`h-10 min-w-10 border px-3 text-sm ${
              s === size
                ? "border-brand bg-brand text-white"
                : "border-line"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <p className="mt-6 font-heading font-bold">Quantity</p>
      <div className="mt-3 flex items-center gap-4">
        <div className="flex items-center border border-line">
          <button
            onClick={() => setQuantity(Math.max(1, quantity - 1))}
            className="h-11 w-10"
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span className="w-8 text-center text-sm">{quantity}</span>
          <button
            onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
            disabled={quantity >= product.stock}
            className="h-11 w-10 disabled:text-gray-300"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>

        <button
          onClick={handleAdd}
          disabled={product.soldOut}
          className="h-11 flex-1 border border-black font-heading hover:bg-black hover:text-white disabled:border-gray-300 disabled:text-gray-400 disabled:hover:bg-transparent"
        >
          {product.soldOut ? "Sold out" : "Add to cart"}
        </button>
      </div>
    </div>
  );
}
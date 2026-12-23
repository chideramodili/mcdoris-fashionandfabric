"use client";

import { useState } from "react";
import { Product } from "../types/product";

export default function ProductGallery({ product }: { product: Product }) {
  const images = product.images?.length
    ? product.images
    : product.image
    ? [product.image]
    : [];

  const [active, setActive] = useState(0);

  if (images.length === 0) {
    return <div className="aspect-[3/4] w-full bg-gray-200" />;
  }

  return (
    <div className="flex flex-col gap-4 md:flex-row">
      {images.length > 1 && (
        <div className="order-2 flex gap-2 overflow-x-auto md:order-1 md:flex-col md:overflow-visible">
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              onClick={() => setActive(index)}
              aria-label={`Show picture ${index + 1}`}
              className={`h-20 w-16 shrink-0 border-2 ${
                index === active ? "border-black" : "border-transparent"
              }`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="order-1 flex-1 md:order-2">
        <img
          src={images[active]}
          alt={product.name}
          className="aspect-[3/4] w-full object-cover"
        />
      </div>
    </div>
  );
}
"use client";

import { useState } from "react";

export default function ProductGallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [active, setActive] = useState(0);

  if (images.length === 0) {
    return <div className="h-96 w-full bg-gray-200" />;
  }

  return (
    <div className="md:flex md:flex-row-reverse md:gap-4">
      <img
        src={images[active]}
        alt={name}
        className="h-96 w-full object-cover md:w-auto md:flex-1"
      />

      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto md:mt-0 md:flex-col">
          {images.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setActive(i)}
              className={`shrink-0 border-2 ${i === active ? "border-black" : "border-transparent"}`}
            >
              <img src={src} alt={`${name} ${i + 1}`} className="h-20 w-16 object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
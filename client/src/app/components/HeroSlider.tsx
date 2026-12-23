"use client";

import { useEffect, useState } from "react";
import { Banner } from "../types/banner";
import Button from "./Button";

export default function HeroSlider({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const count = banners.length;

  // Move to the next banner every 5 seconds
  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(id);
  }, [count, index]);

  if (count === 0) return null;

  const current = banners[index];

  function next() {
    setIndex((index + 1) % count);
  }

  function previous() {
    setIndex((index - 1 + count) % count);
  }

  return (
    <section className="mx-auto max-w-7xl px-6">
      <div className="relative">
        <div className="relative h-64 overflow-hidden bg-gray-200 md:h-[28rem]">
          {banners.map((banner, i) => (
            <div
              key={banner.id}
              className={`absolute inset-0 transition-opacity duration-700 ${
                i === index ? "opacity-100" : "opacity-0"
              }`}
            >
              {banner.image && (
                <img
                  src={banner.image}
                  alt={banner.title}
                  className="h-full w-full object-cover"
                />
              )}
              <h2 className="sr-only">{banner.title}</h2>
              <p className="sr-only">{banner.text}</p>
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              onClick={previous}
              aria-label="Previous banner"
              className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-xl shadow md:-left-5"
            >
              ‹
            </button>
            <button
              onClick={next}
              aria-label="Next banner"
              className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-xl shadow md:-right-5"
            >
              ›
            </button>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Button href={current.buttonLink}>{current.buttonLabel}</Button>
      </div>
    </section>
  );
}
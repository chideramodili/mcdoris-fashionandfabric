"use client";

import { useState, useEffect } from "react";
import { Banner } from "../types/banner";
import Button from "./Button";

export default function HeroSlider({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (banners.length < 2) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % banners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) return null;

  const slide = banners[index];

  function next() {
    setIndex((index + 1) % banners.length);
  }

  function previous() {
    setIndex((index - 1 + banners.length) % banners.length);
  }

   return (
    <section className="mx-auto max-w-7xl px-6 py-10 text-center">
      <div className="relative">
        {slide.image ? (
          <img src={slide.image} alt={slide.title} className="h-64 md:h-96 w-full object-cover" />
        ) : (
          <div className="h-64 md:h-96 w-full bg-gray-200" />
        )}

        {banners.length > 1 && (
          <>
            <button
              onClick={previous}
              aria-label="Previous slide"
              className="absolute left-4 top-1/2 -translate-y-1/2 border bg-white px-4 py-2"
            >
              ←
            </button>
            <button
              onClick={next}
              aria-label="Next slide"
              className="absolute right-4 top-1/2 -translate-y-1/2 border bg-white px-4 py-2"
            >
              →
            </button>
          </>
        )}
      </div>

      <h1 className="mt-6 text-3xl font-bold md:text-5xl">{slide.title}</h1>
      <p className="mt-4">{slide.text}</p>
      <div className="mt-6">
        <Button href={slide.buttonLink}>{slide.buttonLabel}</Button>
      </div>

      {banners.length > 1 && (
        <div className="mt-6 flex justify-center gap-2">
          {banners.map((b, i) => (
            <button
              key={b.id}
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
              className={`h-3 w-3 rounded-full ${i === index ? "bg-black" : "bg-gray-300"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
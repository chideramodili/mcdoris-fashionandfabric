"use client";

import { useState } from "react";
import { Testimonial } from "../types/home";

function TestimonialCard({ item }: { item: Testimonial }) {
  const stars = Math.round(item.rating);

  return (
    <div className="flex flex-col items-center gap-6 bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.08)] md:flex-row md:items-start md:p-8">
      <div className="relative mb-3 ml-3 shrink-0">
        <div className="absolute -bottom-3 -left-3 h-full w-full bg-amber-200" />
        {item.photo ? (
          <img
            src={item.photo}
            alt={item.name}
            className="relative h-36 w-36 object-cover md:h-52 md:w-52"
          />
        ) : (
          <div className="relative h-36 w-36 bg-gray-200 md:h-52 md:w-52" />
        )}
      </div>

      <div>
        <p className="text-sm md:text-base">“{item.quote}”</p>
        <p className="mt-3 text-brand">
          {"★".repeat(stars)}
          {"☆".repeat(5 - stars)}
        </p>
        <hr className="my-4 border-line" />
        <p className="font-heading text-xl">{item.name}</p>
        <p className="text-sm text-muted">{item.role}</p>
      </div>
    </div>
  );
}

export default function Testimonials({
  testimonials,
}: {
  testimonials: Testimonial[];
}) {
  const [position, setPosition] = useState(0);
  const count = testimonials.length;

  if (count === 0) return null;

  // Show the current review plus two on each side (they slide in and out)
  const reach = count > 1 ? 2 : 0;
  const offsets = Array.from({ length: reach * 2 + 1 }, (_, i) => i - reach);

  return (
    <section className="bg-gray-50 py-12 md:py-20">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="text-center text-3xl md:text-4xl">
          This Is What Our Customers Say
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-sm text-muted">
          Real words from people who love their McDoris pieces.
        </p>

        <div className="mt-10 overflow-hidden px-3 py-4">
          <div className="grid">
            {offsets.map((offset) => {
              const slot = position + offset;
              const item = testimonials[((slot % count) + count) % count];
              const opacity =
                offset === 0 ? 1 : Math.abs(offset) === 1 ? 0.4 : 0;

              return (
                <div
                  key={slot}
                  aria-hidden={offset !== 0}
                  className={`col-start-1 row-start-1 w-full justify-self-center transition-[transform,opacity] duration-700 ease-out md:w-1/2 ${
                    offset !== 0 ? "pointer-events-none" : ""
                  }`}
                  style={{
                    transform: `translateX(${offset * 110}%)`,
                    opacity,
                  }}
                >
                  <TestimonialCard item={item} />
                </div>
              );
            })}
          </div>
        </div>

        {count > 1 && (
          <div className="mt-6 flex justify-center gap-3">
            <button
              onClick={() => setPosition(position - 1)}
              aria-label="Previous review"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-xl shadow"
            >
              ‹
            </button>
            <button
              onClick={() => setPosition(position + 1)}
              aria-label="Next review"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-xl shadow"
            >
              ›
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
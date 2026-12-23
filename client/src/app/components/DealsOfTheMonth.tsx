"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Deal } from "../types/home";
import Countdown from "./Countdown";
import Button from "./Button";

export default function DealsOfTheMonth({ deal }: { deal: Deal }) {
  const [position, setPosition] = useState(0);
  const count = deal.products.length;

  // Move forward one place every 5 seconds
  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => setPosition((p) => p + 1), 5000);
    return () => clearInterval(id);
  }, [count, position]);

  if (count === 0) return null;

  const current = ((position % count) + count) % count;

  // Slots: -1 (just left), 0 (big), 1, 2 (visible), 3 (waiting on the right)
  const last = count >= 3 ? 3 : count - 1;
  const offsets = Array.from({ length: last + 2 }, (_, i) => i - 1);

  return (
    <section className="bg-gray-50 py-12 md:py-20">
      <div className="mx-auto grid max-w-7xl gap-8 px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-10 md:gap-y-0">
        {/* Text and countdown */}
        <div className="md:col-start-1 md:row-start-1">
          <h2 className="text-3xl md:text-4xl">{deal.title}</h2>
          <p className="mt-4 text-sm text-muted">{deal.text}</p>

          <div className="mt-6">
            <Button href={deal.buttonLink}>{deal.buttonLabel}</Button>
          </div>

          <p className="mt-10 text-xl font-medium">
            Hurry, Before It&apos;s Too Late!
          </p>
          <Countdown endsAt={deal.endsAt} />
        </div>

        {/* Pictures */}
        <div className="md:col-start-2 md:row-span-2 md:row-start-1">
          <div className="relative h-[26rem] overflow-hidden md:h-[28rem]">
            {offsets.map((offset) => {
              const slot = position + offset;
              const index = ((slot % count) + count) % count;
              const product = deal.products[index];

              return (
                <Link
                  key={slot}
                  href={`/products/${product.id}`}
                  data-slot={offset}
                  aria-hidden={offset !== 0}
                  tabIndex={offset !== 0 ? -1 : undefined}
                  className="deal-item block"
                >
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-gray-200" />
                  )}

                  <div
                    className={`absolute bottom-0 left-4 bg-white px-6 py-4 shadow transition-opacity duration-700 ${
                      offset === 0 ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    <p className="text-sm text-muted">
                      {String(index + 1).padStart(2, "0")} — {deal.label}
                    </p>
                    <p className="text-2xl font-medium">{deal.discount}</p>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-6 flex justify-center gap-3 md:justify-start">
            {deal.products.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setPosition(position + (i - current))}
                aria-label={`Show deal ${i + 1}`}
                className={`h-3 w-3 rounded-full ${
                  i === current
                    ? "bg-black ring-2 ring-black ring-offset-2"
                    : "bg-gray-300"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Arrows: under the pictures on phones, under the countdown on desktop */}
        <div className="flex justify-center gap-3 md:col-start-1 md:row-start-2 md:mt-8 md:justify-start md:self-start">
          <button
            onClick={() => setPosition(position - 1)}
            aria-label="Previous deal"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-xl shadow"
          >
            ‹
          </button>
          <button
            onClick={() => setPosition(position + 1)}
            aria-label="Next deal"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-xl shadow"
          >
            ›
          </button>
        </div>
      </div>
    </section>
  );
}
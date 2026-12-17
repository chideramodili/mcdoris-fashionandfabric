"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Product } from "../types/product";
import ProductCard from "./ProductCard";

const DISCOUNT_TAB = "Discount Deals";

export default function NewArrivals({ products }: { products: Product[] }) {
  const [homeCategories, setHomeCategories] = useState<string[]>([]);
  const [chosen, setChosen] = useState("");

  // Ask which categories the admin ticked "Show on homepage".
  useEffect(() => {
    fetch("/api/categories?home=1")
      .then((res) => res.json())
      .then((names) => setHomeCategories(names))
      .catch(() => setHomeCategories([]));
  }, []);

  const tabs = [...homeCategories, DISCOUNT_TAB];
  const active = chosen && tabs.includes(chosen) ? chosen : tabs[0];

  const shown =
    active === DISCOUNT_TAB
      ? products.filter((p) => p.oldPrice)
      : products.filter(
          (p) => p.category.toLowerCase() === active.toLowerCase()
        );

  const viewMoreLink =
    active === DISCOUNT_TAB
      ? "/shop"
      : `/category/${encodeURIComponent(active)}`;

  return (
    <section className="mx-auto max-w-7xl px-6 py-12 md:py-16">
      <h2 className="text-center text-3xl md:text-4xl">New Arrivals</h2>

      {/* Tabs: they scroll sideways on a phone */}
      <div className="mt-8 flex gap-6 overflow-x-auto md:justify-center">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setChosen(tab)}
            className={`shrink-0 border-b-2 pb-1 text-sm ${
              tab === active
                ? "border-brand text-brand"
                : "border-transparent text-muted"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted">
          Nothing here yet.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
          {shown.slice(0, 6).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      <div className="mt-10 text-center">
        <Link
          href={viewMoreLink}
          className="inline-block bg-lemon px-10 py-3 font-semibold"
        >
          View More
        </Link>
      </div>
    </section>
  );
}
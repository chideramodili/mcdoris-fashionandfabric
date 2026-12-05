"use client";

import { useState } from "react";
import { Product } from "../types/product";
import ProductCard from "./ProductCard";

const PAGE_SIZE = 6;

const priceRanges = [
  { label: "$0 - $50", min: 0, max: 50 },
  { label: "$50 - $100", min: 50, max: 100 },
  { label: "$100 - $150", min: 100, max: 150 },
  { label: "$150+", min: 150, max: Infinity },
];

export default function ShopList({ products }: { products: Product[] }) {
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [range, setRange] = useState(-1);
  const [sort, setSort] = useState("default");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const allSizes = Array.from(new Set(products.flatMap((p) => p.sizes)));
  const allColors = Array.from(new Set(products.flatMap((p) => p.colors)));

  let visible = products.filter((p) => {
    if (size && !p.sizes.includes(size)) return false;
    if (color && !p.colors.includes(color)) return false;
    if (range >= 0) {
      const r = priceRanges[range];
      if (p.price < r.min || p.price >= r.max) return false;
    }
    return true;
  });

  if (sort === "low") visible = [...visible].sort((a, b) => a.price - b.price);
  if (sort === "high") visible = [...visible].sort((a, b) => b.price - a.price);
  if (sort === "name") visible = [...visible].sort((a, b) => a.name.localeCompare(b.name));

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const pageItems = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  function clearFilters() {
    setSize("");
    setColor("");
    setRange(-1);
    setPage(1);
  }

  const chip = (active: boolean) =>
    `border px-3 py-2 ${active ? "bg-black text-white" : ""}`;

  return (
    <div className="md:grid md:grid-cols-[220px_1fr] md:gap-8">
      <aside>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="mb-4 w-full border px-4 py-3 md:hidden"
        >
          {showFilters ? "Hide filters" : "Show filters"}
        </button>

        <div className={`${showFilters ? "block" : "hidden"} md:block`}>
          <h2 className="font-semibold">Size</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {allSizes.map((s) => (
              <button
                key={s}
                onClick={() => { setSize(size === s ? "" : s); setPage(1); }}
                className={chip(size === s)}
              >
                {s}
              </button>
            ))}
          </div>

          <h2 className="mt-6 font-semibold">Color</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {allColors.map((c) => (
              <button
                key={c}
                onClick={() => { setColor(color === c ? "" : c); setPage(1); }}
                className={chip(color === c)}
              >
                {c}
              </button>
            ))}
          </div>

          <h2 className="mt-6 font-semibold">Price</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {priceRanges.map((r, i) => (
              <button
                key={r.label}
                onClick={() => { setRange(range === i ? -1 : i); setPage(1); }}
                className={chip(range === i)}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button onClick={clearFilters} className="mt-6 underline">
            Clear filters
          </button>
        </div>
      </aside>

      <div>
        <div className="mb-6 flex items-center justify-between gap-4">
          <p>{visible.length} products</p>
          <select
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1); }}
            className="border px-3 py-2"
          >
            <option value="default">Best selling</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </div>

        {pageItems.length === 0 ? (
          <p>No products match your filters.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-8">
            {pageItems.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-10 flex justify-center gap-2">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => setPage(n)}
                className={`h-10 w-10 border ${n === current ? "bg-black text-white" : ""}`}
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
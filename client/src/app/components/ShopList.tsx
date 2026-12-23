"use client";

import { useState } from "react";
import { Product } from "../types/product";
import { CURRENCY } from "../lib/settings";
import ProductCard from "./ProductCard";

const PAGE_SIZE = 6;
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL"];

const PRICE_RANGES = [
  { min: 0, max: 50 },
  { min: 50, max: 100 },
  { min: 100, max: 150 },
  { min: 150, max: 200 },
  { min: 200, max: Infinity },
];

type SortKey = "best" | "low" | "high" | "name";

function rank(size: string) {
  const index = SIZE_ORDER.indexOf(size);
  return index === -1 ? 99 : index;
}

function toggle(list: string[], value: string) {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function rangeLabel(range: { min: number; max: number }) {
  if (range.max === Infinity) return `${CURRENCY}${range.min}+`;
  return `${CURRENCY}${range.min} – ${CURRENCY}${range.max}`;
}

export default function ShopList({ products }: { products: Product[] }) {
  const [sizes, setSizes] = useState<string[]>([]);
  const [rangeIndex, setRangeIndex] = useState<number | null>(null);
  const [sort, setSort] = useState<SortKey>("best");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const allSizes = [...new Set(products.flatMap((p) => p.sizes))].sort(
    (a, b) => rank(a) - rank(b)
  );

  function toggleSize(value: string) {
    setSizes(toggle(sizes, value));
    setPage(1);
  }

  function chooseRange(index: number) {
    setRangeIndex(rangeIndex === index ? null : index);
    setPage(1);
  }

  function clearFilters() {
    setSizes([]);
    setRangeIndex(null);
    setPage(1);
  }

  function changePage(number: number) {
    setPage(number);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filtered = products.filter((p) => {
    if (sizes.length && !p.sizes.some((s) => sizes.includes(s))) return false;
    if (rangeIndex !== null) {
      const range = PRICE_RANGES[rangeIndex];
      if (p.price < range.min || p.price >= range.max) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "low") return a.price - b.price;
    if (sort === "high") return b.price - a.price;
    if (sort === "name") return a.name.localeCompare(b.name);
    return (b.soldCount ?? 0) - (a.soldCount ?? 0);
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = sorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const hasFilters = sizes.length > 0 || rangeIndex !== null;

  return (
    <div className="mx-auto max-w-7xl px-6 pb-16 lg:grid lg:grid-cols-[220px_1fr] lg:gap-10">
      {/* Filters */}
      <aside>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="mb-6 border border-line px-5 py-2 text-sm lg:hidden"
        >
          {showFilters ? "Hide filters" : "Show filters"}
        </button>

        <div className={`${showFilters ? "block" : "hidden"} mb-8 lg:mb-0 lg:block`}>
          <h2 className="text-2xl">Filters</h2>

          <h3 className="mt-6 text-lg">Size</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {allSizes.map((size) => (
              <button
                key={size}
                onClick={() => toggleSize(size)}
                className={`flex h-9 min-w-9 items-center justify-center rounded border px-2 text-xs ${
                  sizes.includes(size)
                    ? "border-brand bg-brand text-white"
                    : "border-line text-muted"
                }`}
              >
                {size}
              </button>
            ))}
          </div>

          <h3 className="mt-8 text-lg">Prices</h3>
          <div className="mt-3 flex flex-col items-start gap-2 text-sm">
            {PRICE_RANGES.map((range, index) => (
              <button
                key={index}
                onClick={() => chooseRange(index)}
                className={
                  rangeIndex === index ? "font-semibold text-black" : "text-muted"
                }
              >
                {rangeLabel(range)}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button onClick={clearFilters} className="mt-6 text-sm underline">
              Clear filters
            </button>
          )}
        </div>
      </aside>

      {/* Products */}
      <section>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SortKey);
              setPage(1);
            }}
            className="cursor-pointer bg-transparent text-sm font-medium outline-none"
          >
            <option value="best">Best selling</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
            <option value="name">Name: A to Z</option>
          </select>

          <p className="text-sm text-muted">
            {sorted.length} product{sorted.length === 1 ? "" : "s"}
          </p>
        </div>

        {visible.length === 0 ? (
          <div>
            <p>No products match your filters.</p>
            <button onClick={clearFilters} className="mt-2 underline">
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-6">
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-12 flex flex-wrap items-center justify-center gap-2 text-sm">
            {currentPage > 1 && (
              <button
                onClick={() => changePage(currentPage - 1)}
                aria-label="Previous page"
                className="h-9 w-9 rounded-full hover:bg-gray-100"
              >
                ‹
              </button>
            )}

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
              <button
                key={number}
                onClick={() => changePage(number)}
                className={`h-9 w-9 rounded-full ${
                  number === currentPage
                    ? "bg-gray-200 font-semibold"
                    : "hover:bg-gray-100"
                }`}
              >
                {number}
              </button>
            ))}

            {currentPage < totalPages && (
              <button
                onClick={() => changePage(currentPage + 1)}
                aria-label="Next page"
                className="h-9 w-9 rounded-full hover:bg-gray-100"
              >
                »
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
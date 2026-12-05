"use client";

import { useState } from "react";
import { Product } from "../types/product";
import ProductCard from "./ProductCard";
import Button from "./Button";

const categories = [
  "All",
  "Men's Fashion",
  "Women's Fashion",
  "Women Accessories",
  "Men Accessories",
  "Discount Deals",
];

export default function NewArrivals({ products }: { products: Product[] }) {
  const [active, setActive] = useState("All");

  const visible = products.filter((p) => {
    if (active === "All") return true;
    if (active === "Discount Deals") return p.oldPrice !== undefined;
    return p.category === active;
  });

  return (
    <section className="mx-auto mt-20 max-w-7xl px-6">
      <h2 className="text-center text-3xl font-bold">New Arrivals</h2>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setActive(c)}
            className={`border px-5 py-3 ${active === c ? "bg-black text-white" : ""}`}
          >
            {c}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-8 text-center">No products in this category yet.</p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-8">
          {visible.slice(0, 6).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      <div className="mt-10 text-center">
        <Button href="/shop">View More</Button>
      </div>
    </section>
  );
}
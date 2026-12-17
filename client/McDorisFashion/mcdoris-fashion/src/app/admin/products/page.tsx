"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Product } from "../../types/product";
import { adminGetProducts, adminDeleteProduct } from "../../lib/admin";
import { CURRENCY } from "../../lib/settings";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    adminGetProducts()
      .then(setProducts)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load.")
      );
  }, []);

  async function handleDelete(id: string) {
    setError("");
    try {
      await adminDeleteProduct(id);
      setProducts((current) => current?.filter((p) => p.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setConfirmId(null);
    }
  }

  // Keep only the products that match what was typed.
  const term = search.trim().toLowerCase();
  const shown =
    products?.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term)
    ) ?? [];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Products</h1>
        <Link
          href="/admin/products/new"
          className="bg-lemon px-6 py-2 text-sm font-semibold"
        >
          + Add product
        </Link>
      </div>

      <div className="mt-6 max-w-xl">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">
            Search products
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type a name, brand or category"
            className="w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black"
          />
        </label>
        {products && (
          <p className="mt-1 text-xs text-muted">
            Showing {shown.length} of {products.length}
          </p>
        )}
      </div>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}
      {!products && !error && (
        <p className="mt-6 text-sm text-muted">Loading...</p>
      )}
      {products && products.length === 0 && (
        <p className="mt-6 text-sm text-muted">No products yet.</p>
      )}
      {products && products.length > 0 && shown.length === 0 && (
        <p className="mt-6 text-sm text-muted">
          No products match &quot;{search}&quot;.
        </p>
      )}

      <ul className="mt-6 divide-y divide-line border border-line bg-white">
        {shown.map((p) => (
          <li key={p.id} className="flex items-center gap-4 p-4">
            {p.image ? (
              <img
                src={p.image}
                alt=""
                className="h-16 w-14 shrink-0 object-cover"
              />
            ) : (
              <div className="h-16 w-14 shrink-0 bg-gray-200" />
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{p.name}</p>
              <p className="text-xs text-muted">{p.category}</p>
              <p className="text-sm">
                {CURRENCY}
                {p.price.toLocaleString()}
                <span className="ml-3 text-xs text-muted">
                  {p.soldOut ? "Sold out" : `${p.stock} in stock`}
                </span>
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
              <Link href={`/admin/products/${p.id}`} className="underline">
                Edit
              </Link>
              {confirmId === p.id ? (
                <span>
                  Sure?{" "}
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="text-red-500 underline"
                  >
                    Yes
                  </button>{" "}
                  <button
                    onClick={() => setConfirmId(null)}
                    className="underline"
                  >
                    No
                  </button>
                </span>
              ) : (
                <button
                  onClick={() => setConfirmId(p.id)}
                  className="text-red-500 underline"
                >
                  Delete
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
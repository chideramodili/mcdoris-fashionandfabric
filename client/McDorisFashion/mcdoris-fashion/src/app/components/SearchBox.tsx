"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CURRENCY } from "../lib/settings";
import { SearchIcon } from "./Icons";

type Suggestion = {
  id: string;
  name: string;
  price: number;
  image?: string;
};

export default function SearchBox() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Suggestion[]>([]);
  const [searched, setSearched] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Ask the server for suggestions, 300ms after the visitor stops typing
  useEffect(() => {
    const text = query.trim();

    if (!text) {
      setResults([]);
      setSearched(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(text)}`
        );
        const data = await response.json();
        if (!cancelled) setResults(data);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearched(true);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function closeAndClear() {
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={boxRef} className="md:relative">
      <button onClick={() => setOpen(!open)} aria-label="Search">
  <SearchIcon />
</button>

      {open && (
        <div className="fixed inset-x-4 top-16 z-50 border bg-white p-3 shadow-lg md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-96">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products..."
            className="w-full border px-4 py-3"
          />

          {results.map((product) => (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              onClick={closeAndClear}
              className="mt-2 flex items-center gap-3 p-2 hover:bg-gray-100"
            >
              {product.image ? (
                <img
                  src={product.image}
                  alt=""
                  className="h-12 w-12 object-cover"
                />
              ) : (
                <div className="h-12 w-12 bg-gray-200" />
              )}
              <span className="flex-1">{product.name}</span>
              <span>
                {CURRENCY}
                {product.price.toLocaleString()}
              </span>
            </Link>
          ))}

          {searched && results.length === 0 && (
            <p className="mt-3 text-sm text-gray-600">No products found.</p>
          )}
        </div>
      )}
    </div>
  );
}
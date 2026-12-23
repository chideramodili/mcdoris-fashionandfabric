"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SearchBox from "./SearchBox";
import CartLink from "./CartLink";
import AccountLink from "./AccountLink";
import { PAYMENTS_ENABLED } from "../lib/settings";

export default function Header() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  const [open, setOpen] = useState(false); // phone menu
  const [catsOpen, setCatsOpen] = useState(false); // categories inside phone menu
  const [deskCatsOpen, setDeskCatsOpen] = useState(false); // categories on bigger screens
  const [categories, setCategories] = useState<string[]>([]);
  const deskCatsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => setCategories([]));
  }, []);

  // Close everything when the page changes
  useEffect(() => {
    setOpen(false);
    setCatsOpen(false);
    setDeskCatsOpen(false);
  }, [pathname]);

  // Stop the page behind from scrolling while the phone menu is open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Close the bigger-screen dropdown when you tap or click outside it
  useEffect(() => {
    function onOutside(e: MouseEvent | TouchEvent) {
      if (
        deskCatsRef.current &&
        !deskCatsRef.current.contains(e.target as Node)
      ) {
        setDeskCatsOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
    };
  }, []);

  const linkClass = (href: string) =>
    `text-brand hover:opacity-80 ${
      pathname === href ? "underline underline-offset-4" : ""
    }`;

  const phoneLink = (href: string) =>
    `block border-b border-line py-4 text-lg ${
      pathname === href ? "font-semibold text-brand" : "text-brand"
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white">
      {/* ===== PHONE BAR ===== */}
      <div className="flex h-16 items-center justify-between px-4 md:hidden">
        <Link href="/" className="font-heading text-2xl text-brand">
          McDoris
        </Link>

        <div className="flex items-center gap-2">
          {PAYMENTS_ENABLED && <CartLink />}
          <button
            type="button"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-line text-xl text-brand"
          >
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {/* ===== PHONE MENU PANEL ===== */}
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-50 overflow-y-auto bg-white px-4 pb-10 md:hidden">
          <div className="py-4">
            <SearchBox />
          </div>

          <nav>
            <Link href="/" className={phoneLink("/")}>
              Home
            </Link>
            <Link href="/about" className={phoneLink("/about")}>
              About
            </Link>

            {/* Categories: closed until you tap */}
            <button
              type="button"
              aria-expanded={catsOpen}
              onClick={() => setCatsOpen((v) => !v)}
              className="flex w-full items-center justify-between border-b border-line py-4 text-left text-lg text-brand"
            >
              <span>Categories</span>
              <span>{catsOpen ? "⌃" : "⌄"}</span>
            </button>
            {catsOpen && (
              <div className="bg-gray-50 px-4">
                {categories.length === 0 && (
                  <p className="py-3 text-sm text-muted">No categories yet</p>
                )}
                {categories.map((name) => (
                  <Link
                    key={name}
                    href={`/category/${encodeURIComponent(name)}`}
                    className="block border-b border-line py-3 last:border-b-0"
                  >
                    {name}
                  </Link>
                ))}
              </div>
            )}

            <Link href="/contact" className={phoneLink("/contact")}>
              Contact
            </Link>
            <Link href="/shop" className={phoneLink("/shop")}>
              Shop
            </Link>
          </nav>

          <div className="mt-6 flex items-center gap-4">
            <AccountLink />
          </div>
        </div>
      )}

      {/* ===== DESKTOP BAR ===== */}
      <div className="mx-auto hidden max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 py-4 md:grid">
        <Link href="/" className="font-heading text-2xl text-brand">
          McDoris
        </Link>

        <nav className="flex items-center gap-6">
          <Link href="/" className={linkClass("/")}>
            Home
          </Link>
          <Link href="/about" className={linkClass("/about")}>
            About
          </Link>

          {/* Categories: opens on click, closes when you click elsewhere */}
          <div ref={deskCatsRef} className="relative">
            <button
              type="button"
              aria-expanded={deskCatsOpen}
              onClick={() => setDeskCatsOpen((v) => !v)}
              className="text-brand hover:opacity-80"
            >
              Categories {deskCatsOpen ? "⌃" : "⌄"}
            </button>
            {deskCatsOpen && (
              <div className="absolute left-0 top-full z-50 min-w-44 rounded-lg border border-line bg-white py-2 shadow-lg">
                {categories.length === 0 && (
                  <p className="px-4 py-2 text-sm text-muted">
                    No categories yet
                  </p>
                )}
                {categories.map((name) => (
                  <Link
                    key={name}
                    href={`/category/${encodeURIComponent(name)}`}
                    className="block px-4 py-2 text-sm hover:bg-gray-50"
                  >
                    {name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link href="/contact" className={linkClass("/contact")}>
            Contact
          </Link>
          <Link href="/shop" className={linkClass("/shop")}>
            Shop
          </Link>

          {isHome && <AccountLink />}
        </nav>

        <div className="flex items-center justify-end gap-3">
          {!isHome && (
            <>
              <SearchBox />
              <AccountLink />
              {PAYMENTS_ENABLED && <CartLink />}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
"use client";

import { useState } from "react";
import Link from "next/link";
import CartLink from "./CartLink";
import AccountLink from "./AccountLink";
import SearchBox from "./SearchBox";
const links = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/products", label: "Products" },
];

const pageLinks = [
  { href: "/about", label: "About Us" },
  { href: "/faq", label: "FAQ" },
  { href: "/returns", label: "Returns" },
];

export default function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="mx-auto max-w-7xl px-6 py-5">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-2xl font-bold md:text-3xl">
          McDoris
        </Link>

        <nav className="hidden items-center gap-10 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}

          <div className="group relative">
            <span className="cursor-pointer">Pages ▾</span>
            <div className="absolute left-0 top-full z-40 hidden min-w-40 flex-col gap-3 border bg-white p-4 group-hover:flex">
              {pageLinks.map((l) => (
                <Link key={l.href} href={l.href}>
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
        </nav>

        <div className="flex items-center gap-4">
          <SearchBox />
          <AccountLink />
          <CartLink />
          <button
            onClick={() => setOpen(!open)}
            aria-label="Menu"
            className="text-2xl md:hidden"
          >
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {open && (
        <nav className="mt-4 flex flex-col gap-4 md:hidden">
          {[...links, ...pageLinks].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
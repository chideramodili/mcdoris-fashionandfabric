"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SearchBox from "./SearchBox";
import AccountLink from "./AccountLink";
import CartLink from "./CartLink";

function NavLink({
  href,
  children,
  onClick,
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <Link
      href={href}
      onClick={onClick}
      className={`text-sm text-brand underline-offset-8 hover:underline ${
        active && href !== "/" ? "underline" : ""
      }`}
    >
      {children}
    </Link>
  );
}

export default function Header() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  const [menuOpen, setMenuOpen] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => setCategories(data))
      .catch(() => setCategories([]));
  }, []);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="relative z-40 bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center gap-4 px-6 py-4 md:grid-cols-[1fr_auto_1fr]">
        {/* Logo */}
        <Link href="/" className="font-heading text-3xl text-brand md:text-4xl">
          McDoris
        </Link>

        {/* Desktop links, in the middle */}
        <nav className="hidden items-center gap-8 md:flex">
          <NavLink href="/">Home</NavLink>
          <NavLink href="/about">About</NavLink>

          <div className="group relative">
            <span className="cursor-pointer text-sm text-brand">
              Categories ⌄
            </span>
            {categories.length > 0 && (
              <div className="invisible absolute left-0 top-full z-50 w-48 border border-line bg-white p-2 shadow-lg group-hover:visible">
                {categories.map((c) => (
                  <Link
                    key={c}
                    href={`/category/${encodeURIComponent(c)}`}
                    className="block px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    {c}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <NavLink href="/contact">Contact</NavLink>
          <NavLink href="/shop">Shop</NavLink>

          {/* Homepage only: Sign in + Sign Up sit right after the links */}
          {isHome && <AccountLink />}
        </nav>

        {/* Right side */}
        <div className="flex items-center justify-end gap-4">
          {!isHome && <SearchBox />}
          <div className={isHome ? "md:hidden" : ""}>
            <AccountLink />
          </div>
          {!isHome && <CartLink />}

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Menu"
            className="text-2xl leading-none text-brand md:hidden"
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {/* Phone menu */}
      {menuOpen && (
        <nav className="space-y-4 border-t border-line bg-white px-6 py-5 md:hidden">
          <NavLink href="/" onClick={closeMenu}>
            Home
          </NavLink>
          <div className="space-y-4">
            <NavLink href="/shop" onClick={closeMenu}>
              Shop
            </NavLink>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-brand">Categories</p>
            {categories.map((c) => (
              <Link
                key={c}
                href={`/category/${encodeURIComponent(c)}`}
                onClick={closeMenu}
                className="block pl-4 text-sm"
              >
                {c}
              </Link>
            ))}
          </div>
          <div className="space-y-4">
            <NavLink href="/about" onClick={closeMenu}>
              About
            </NavLink>
          </div>
          <div className="space-y-4">
            <NavLink href="/contact" onClick={closeMenu}>
              Contact
            </NavLink>
          </div>
        </nav>
      )}
    </header>
  );
}
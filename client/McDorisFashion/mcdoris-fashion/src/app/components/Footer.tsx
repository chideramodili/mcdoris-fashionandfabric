import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-gray-200">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-6 py-8 md:flex-row md:justify-between">
        <Link href="/" className="text-2xl font-bold">
          McDoris
        </Link>

        <nav className="flex flex-wrap justify-center gap-x-8 gap-y-3">
          <Link href="/">Home</Link>
          <Link href="/shop">Shop</Link>
          <Link href="/about">About Us</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/returns">Returns</Link>
        </nav>
      </div>

      <p className="px-6 pb-8 text-center text-sm text-gray-500">
        © 2026 McDoris Fashion & Fabrics. All rights reserved.
      </p>
    </footer>
  );
}
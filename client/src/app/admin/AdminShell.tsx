"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getAdmin, adminLogout, Admin } from "../lib/admin";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
    { href: "/admin/categories", label: "Categories" },
  { href: "/admin/banners", label: "Banners" },
  { href: "/admin/deal", label: "Deal of the month" },
  { href: "/admin/instagram", label: "Instagram" },
  { href: "/admin/testimonials", label: "Testimonials" },
  { href: "/admin/site-images", label: "Site images" },
  { href: "/admin/discounts", label: "Discount codes" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/appointment", label: "Appointments" },
  { href: "/admin/order-settings", label: "Order On WhatsApp" },
  { href: "/admin/pages", label: "Pages Text"}
];

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const onLogin = pathname === "/admin/login";

  const [admin, setAdmin] = useState<Admin | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Check who is logged in. If nobody, send them to the login page.
  useEffect(() => {
    if (onLogin) return;
    getAdmin().then((found) => {
      if (found) setAdmin(found);
      else router.replace("/admin/login");
    });
  }, [onLogin, router]);

  async function handleLogout() {
    await adminLogout();
    router.replace("/admin/login");
  }

  // The login page has no sidebar.
  if (onLogin) return <>{children}</>;

  if (!admin) {
    return <div className="p-10 text-sm text-muted">Loading...</div>;
  }

  const nav = (
    <nav className="space-y-1">
      {links.map((link) => {
        const active =
          link.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={() => setMenuOpen(false)}
            className={`block px-4 py-2 text-sm ${
              active ? "bg-lemon font-semibold" : "hover:bg-gray-100"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      {/* Phone: top bar */}
      <div className="flex items-center justify-between border-b border-line px-4 py-3 md:hidden">
        <span className="font-heading text-xl text-brand">McDoris Admin</span>
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Menu"
          className="text-2xl leading-none"
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>
      {menuOpen && <div className="border-b border-line p-2 md:hidden">{nav}</div>}

      {/* Desktop: sidebar */}
      <aside className="hidden flex-col border-r border-line p-4 md:flex">
        <p className="mb-6 px-4 font-heading text-2xl text-brand">McDoris</p>
        {nav}
        <div className="mt-auto border-t border-line px-4 pt-4 text-sm">
          <p className="text-muted">{admin.name}</p>
          <button onClick={handleLogout} className="mt-2 underline">
            Logout
          </button>
        </div>
      </aside>

      <main className="bg-gray-50 p-6 md:p-10">
        {children}
        <button
          onClick={handleLogout}
          className="mt-10 text-sm underline md:hidden"
        >
          Logout
        </button>
      </main>
    </div>
  );
}
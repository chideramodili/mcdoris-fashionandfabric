"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import { UserIcon } from "./Icons";

export default function AccountLink() {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const isHome = usePathname() === "/";

  // Wait until we know if someone is logged in, so nothing flashes.
  if (loading) return <div className="h-9 w-9" />;

  // Logged out
  if (!user) {
    // Homepage: "Sign in" link + "Sign Up" button
    if (isHome) {
      return (
        <div className="flex items-center gap-3 md:gap-6">
          <Link href="/login" className="text-sm text-brand hover:underline">
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-lg border border-brand bg-lemon px-4 py-2 text-sm text-white shadow-lg md:px-6"
          >
            Sign Up
          </Link>
        </div>
      );
    }
    // Other pages: just the icon
    return (
      <Link href="/login" aria-label="Sign in">
        <UserIcon />
      </Link>
    );
  }

  // Logged in
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-sm"
        aria-label="Account menu"
      >
        {!isHome && <UserIcon />}
        <span className={isHome ? "text-brand" : "hidden md:inline"}>
          Hi, {user.name}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-40 border border-line bg-white p-2 shadow-lg">
          <button
            onClick={() => {
              setOpen(false);
              logout();
            }}
            className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
          >
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
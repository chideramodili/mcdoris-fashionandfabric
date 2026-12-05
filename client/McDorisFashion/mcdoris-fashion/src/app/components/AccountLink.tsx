"use client";

import Link from "next/link";
import { useAuth } from "../context/AuthContext";

export default function AccountLink() {
  const { user, loading, logout } = useAuth();

  if (loading) return null;

  if (!user) {
    return <Link href="/login">Login</Link>;
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden md:inline">Hi, {user.name}</span>
      <button onClick={logout} className="underline">
        Logout
      </button>
    </div>
  );
}
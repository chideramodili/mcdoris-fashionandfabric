"use client";

import { usePathname } from "next/navigation";

// Shows its children on every page EXCEPT the homepage.
export default function HideOnHome({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <>{children}</>;
}
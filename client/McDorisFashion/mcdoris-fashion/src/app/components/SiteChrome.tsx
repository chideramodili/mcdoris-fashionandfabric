"use client";

import { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import MiniCart from "./MiniCart";

export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const plainPage = pathname === "/login" || pathname === "/signup";

  if (plainPage) return <>{children}</>;

  return (
    <>
      <Header />
      {children}
      <Footer />
      <MiniCart />
    </>
  );
}
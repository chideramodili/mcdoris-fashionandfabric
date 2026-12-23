"use client";

import { usePathname } from "next/navigation";
import "../focus.css";
import AutoLabel from "./AutoLabel";
import Header from "./Header";
import Footer from "./Footer";
import LegalLinks from "./LegalLinks";
import MiniCart from "./MiniCart";
import ScrollToTop from "./ScrollToTop";

// Pages that have no header, footer or cart.
const bare = ["/login", "/signup", "/forgot-password", "/admin"];

export default function SiteChrome({
  children,
  newsletter,
}: {
  children: React.ReactNode;
  newsletter: React.ReactNode;
}) {
  const pathname = usePathname();
  const hideChrome = bare.some((path) => pathname.startsWith(path));

  if (hideChrome) {
    return (
      <>
        <AutoLabel />
        {children}
      </>
    );
  }

  return (
    <>
      <AutoLabel />
      <Header />
      {children}
      {newsletter}
      <Footer />
      <LegalLinks />
      <MiniCart />
      <ScrollToTop />
    </>
  );
}
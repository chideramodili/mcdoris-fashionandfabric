import type { Metadata } from "next";
import { Poppins, Volkhov } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import SiteChrome from "./components/SiteChrome";
import NewsletterForm from "./components/NewsletterForm";
import { getSiteImages } from "./lib/siteImages";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});

const volkhov = Volkhov({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-volkhov",
});

export const metadata: Metadata = {
  title: {
    default: "McDoris Fashion & Fabrics",
    template: "%s | McDoris Fashion & Fabrics",
  },
  description:
    "Shop quality fashion and fabrics from McDoris Fashion & Fabrics.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const images = await getSiteImages();

  return (
    <html lang="en">
      <body className={`${poppins.variable} ${volkhov.variable} antialiased`}>
        <AuthProvider>
          <CartProvider>
            <SiteChrome
              newsletter={
                <NewsletterForm
                  leftImage={images.newsletterLeft}
                  rightImage={images.newsletterRight}
                />
              }
            >
              {children}
            </SiteChrome>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
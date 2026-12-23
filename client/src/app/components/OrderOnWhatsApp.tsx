"use client";

import { useEffect, useState } from "react";
import { fillMessage, getOrderSettings } from "../lib/orderSettings";

export default function OrderOnWhatsApp() {
  const [href, setHref] = useState("#");

  useEffect(() => {
    getOrderSettings().then((settings) => {
      // The page title is "Product name | McDoris Fashion & Fabrics"
      const product = document.title.split(" | ")[0];
      const text = fillMessage(settings.message, product, window.location.href);
      setHref(`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(text)}`);
    });
  }, []);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block w-full rounded-lg bg-brand px-6 py-3 text-center font-semibold text-white hover:opacity-90"
    >
      Order on WhatsApp
    </a>
  );
}
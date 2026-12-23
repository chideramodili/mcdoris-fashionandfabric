import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.trycloudflare.com"],

  // Turns Tailwind on. Do not delete this block.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },

  // Payments are off: send anyone who opens these pages back to the shop.
  // To bring payments back, delete this redirects block.
  async redirects() {
    return [
      { source: "/cart", destination: "/shop", permanent: false },
      { source: "/checkout", destination: "/shop", permanent: false },
      { source: "/order-confirmation", destination: "/shop", permanent: false },
    ];
  },
};

export default nextConfig;
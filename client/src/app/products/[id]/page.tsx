import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProduct, getProducts } from "../../lib/api";
import {
  CURRENCY,
  DELIVERY_DAYS,
  FREE_SHIPPING_FROM,
} from "../../lib/settings";
import ProductGallery from "../../components/ProductGallery";
import ProductDetails from "../../components/ProductDetails";
import AddToCart from "../../components/AddToCart";
import ShareButton from "../../components/ShareButton";
import ProductCard from "../../components/ProductCard";
import Features from "../../components/Features";
import OrderOnWhatsApp from "@/app/components/OrderOnWhatsApp";
// The browser tab title and the text Google shows.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) return { title: "Product not found" };

  return {
    title: product.name,
    description:
      product.description?.slice(0, 160) ??
      `Buy ${product.name} from McDoris Fashion & Fabrics.`,
  };
}

function dateFromToday(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) notFound();

  const allProducts = await getProducts();
  const related = allProducts
    .filter((p) => p.id !== product.id && p.category === product.category)
    .slice(0, 4);

  return (
    <main>
      <div className="mx-auto grid max-w-7xl gap-10 px-6 pb-8 md:grid-cols-2 md:gap-16">
        <ProductGallery product={product} />

        <div>
          <ProductDetails product={product} />

          {product.description && (
            <div className="mt-6">
              <h2 className="font-heading text-lg font-bold text-black">
                Description
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">
                {product.description}
              </p>
            </div>
          )}

          <OrderOnWhatsApp/>

          <div className="mt-8 border-t border-line pt-5">
            <ShareButton title={product.name} />
          </div>

          <div className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
            <p>
              <strong>Estimated delivery:</strong>{" "}
              {dateFromToday(DELIVERY_DAYS.min)} –{" "}
              {dateFromToday(DELIVERY_DAYS.max)}
            </p>
            <p>
              <strong>Free shipping:</strong> on all orders over {CURRENCY}
              {FREE_SHIPPING_FROM}
            </p>
          </div>

          <div className="mt-6 bg-gray-50 p-6 text-center text-sm">
            Guarantee safe &amp; secure checkout
          </div>
        </div>
      </div>

      <Features />

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 py-12 md:py-16">
          <h2 className="text-3xl md:text-4xl">People Also Loved</h2>
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
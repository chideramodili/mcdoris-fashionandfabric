import Link from "next/link";
import type { Metadata } from "next";
import { getProducts } from "../../lib/api";
import ProductCard from "../../components/ProductCard";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name } = await params;
  return { title: decodeURIComponent(name) };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  const category = decodeURIComponent(name);

  const all = await getProducts();
  const products = all.filter(
    (p) => p.category.toLowerCase() === category.toLowerCase()
  );

  return (
    <main className="mx-auto max-w-7xl px-6 pb-16">
      <div className="pb-8 text-center">
        <h1 className="text-4xl">{category}</h1>
        <p className="mt-2 text-sm text-muted">
          <Link href="/">Home</Link> › <Link href="/shop">Shop</Link> ›{" "}
          {category}
        </p>
      </div>

      {products.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-muted">No products in this category yet.</p>
          <Link
            href="/shop"
            className="mt-6 inline-block bg-lemon px-8 py-3 font-semibold"
          >
            Back to shop
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-3">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </main>
  );
}
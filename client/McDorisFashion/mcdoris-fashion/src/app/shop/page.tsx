import Link from "next/link";
import { getProducts } from "../lib/api";
import ShopList from "../components/ShopList";

export const metadata = { title: "Shop" };
export default async function ShopPage() {
  const products = await getProducts();

  return (
    <main>
      <div className="py-10 text-center md:py-14">
        <h1 className="text-3xl md:text-4xl">Shop</h1>
        <p className="mt-3 text-sm">
          <Link href="/" className="hover:text-brand">
            Home
          </Link>
          <span className="mx-3">›</span>
          Shop
        </p>
      </div>

      <ShopList products={products} />
    </main>
  );
}
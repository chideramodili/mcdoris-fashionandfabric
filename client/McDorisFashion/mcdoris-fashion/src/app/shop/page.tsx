import ShopList from "../components/ShopList";
import { getProducts } from "../lib/api";

export default async function ShopPage() {
  const products = await getProducts();

  return (
    <main className="mx-auto max-w-7xl px-6">
      <h1 className="text-3xl font-bold">Shop</h1>
      <div className="mt-8">
        <ShopList products={products} />
      </div>
    </main>
  );
}
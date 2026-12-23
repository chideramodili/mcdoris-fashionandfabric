import Link from "next/link";
import ProductForm from "../../ProductForm";

export default function NewProductPage() {
  return (
    <div>
      <Link href="/admin/products" className="text-sm underline">
        ← Back to products
      </Link>
      <h1 className="mt-4 text-3xl">Add product</h1>
      <ProductForm />
    </div>
  );
}
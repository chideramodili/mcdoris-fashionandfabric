"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Product } from "../../../types/product";
import { adminGetProduct } from "../../../lib/admin";
import ProductForm from "../../ProductForm";

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [state, setState] = useState<"loading" | "found" | "missing">(
    "loading"
  );

  useEffect(() => {
    adminGetProduct(id).then((found) => {
      if (found) {
        setProduct(found);
        setState("found");
      } else {
        setState("missing");
      }
    });
  }, [id]);

  return (
    <div>
      <Link href="/admin/products" className="text-sm underline">
        ← Back to products
      </Link>
      <h1 className="mt-4 text-3xl">Edit product</h1>

      {state === "loading" && (
        <p className="mt-6 text-sm text-muted">Loading...</p>
      )}
      {state === "missing" && (
        <p className="mt-6 text-sm text-red-500">Product not found.</p>
      )}
      {state === "found" && product && <ProductForm product={product} />}
    </div>
  );
}
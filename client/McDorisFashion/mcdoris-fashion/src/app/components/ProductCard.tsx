import Link from "next/link";
import { Product } from "../types/product";
import { CURRENCY, LOW_STOCK_LIMIT } from "../lib/settings";
import StarRating from "./StarRating";

export default function ProductCard({ product }: { product: Product }) {
  const almostGone = !product.soldOut && product.stock <= LOW_STOCK_LIMIT;

  return (
    <Link href={`/products/${product.id}`} className="block">
      <div className="relative">
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            className="aspect-[3/4] w-full object-cover"
          />
        ) : (
          <div className="aspect-[3/4] w-full bg-gray-200" />
        )}

        {product.soldOut && (
          <span className="absolute left-2 top-2 bg-black px-2 py-1 text-xs text-white">
            Sold out
          </span>
        )}
      </div>

      <h3 className="mt-3 font-semibold">{product.name}</h3>
      <StarRating rating={product.rating} reviewCount={product.reviewCount} />

      <div className="mt-1 flex items-center gap-2">
        <span>
          {CURRENCY}
          {product.price.toLocaleString()}
        </span>
        {product.oldPrice && (
          <span className="text-sm text-gray-400 line-through">
            {CURRENCY}
            {product.oldPrice.toLocaleString()}
          </span>
        )}
        {almostGone && (
          <span className="ml-auto text-xs text-red-500">Almost sold out</span>
        )}
      </div>
    </Link>
  );
}
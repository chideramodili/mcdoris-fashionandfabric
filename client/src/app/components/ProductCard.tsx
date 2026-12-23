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
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gray-500/80 px-2 text-center text-[10px] font-semibold leading-tight text-white">
            SOLD OUT
          </span>
        )}
      </div>

      <p className="mt-3 font-heading text-sm md:text-base">{product.name}</p>
      <StarRating rating={product.rating} reviewCount={product.reviewCount} />

      <div className="mt-1 flex items-center gap-2 text-sm">
        <span className="font-medium">
          {CURRENCY}
          {product.price.toLocaleString()}
        </span>
        {product.oldPrice && (
          <span className="text-muted line-through">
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
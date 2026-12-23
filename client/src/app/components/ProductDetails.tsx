import { Product } from "../types/product";
import { CURRENCY, STOCK_WARNING_AT } from "../lib/settings";
import StarRating from "./StarRating";
import SaleTimer from "./SaleTimer";

export default function ProductDetails({ product }: { product: Product }) {
  const savePercent = product.oldPrice
    ? Math.round((1 - product.price / product.oldPrice) * 100)
    : 0;

  const showStock = !product.soldOut && product.stock <= STOCK_WARNING_AT;
  const stockWidth = Math.min(100, (product.stock / STOCK_WARNING_AT) * 100);

  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted">
        {product.brand}
      </p>
      <h1 className="mt-1 text-3xl md:text-4xl">{product.name}</h1>

      <div className="mt-2">
        <StarRating rating={product.rating} reviewCount={product.reviewCount} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-2xl font-semibold">
          {CURRENCY}
          {product.price.toLocaleString()}
        </span>
        {product.oldPrice && (
          <span className="text-muted line-through">
            {CURRENCY}
            {product.oldPrice.toLocaleString()}
          </span>
        )}
        {savePercent > 0 && (
          <span className="rounded-full bg-red-500 px-3 py-1 text-xs font-semibold text-white">
            SAVE {savePercent}%
          </span>
        )}
      </div>

      {product.saleEndsAt && <SaleTimer endsAt={product.saleEndsAt} />}

      {product.soldOut && (
        <p className="mt-4 font-semibold text-red-500">Sold out</p>
      )}

      {showStock && (
        <div className="mt-5">
          <p className="text-sm">
            Only <strong>{product.stock}</strong> item(s) left in stock!
          </p>
          <div className="mt-2 h-1 w-full bg-gray-200">
            <div
              className="h-1 bg-red-500"
              style={{ width: `${stockWidth}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
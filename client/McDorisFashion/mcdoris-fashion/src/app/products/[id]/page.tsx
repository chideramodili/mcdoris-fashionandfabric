import { getProduct } from "../../lib/api";
import Button from "../../components/Button";
import AddToCart from "../../components/AddToCart";
import ProductGallery from "../../components/ProductGallery";

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await getProduct(id);

  if (!product) {
    return (
      <main className="mx-auto max-w-7xl px-6">
        <p>Product not found.</p>
        <Button href="/shop">Back to Shop</Button>
      </main>
    );
  }

  const images =
    product.images && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];

  return (
    <main className="mx-auto max-w-7xl px-6">
      <div className="md:grid md:grid-cols-2 md:gap-10">
        <ProductGallery images={images} name={product.name} />

        <div className="mt-6 md:mt-0">
          <h1 className="text-3xl font-bold">{product.name}</h1>

          <p className="mt-2 text-xl">
            ${product.price}
            {product.oldPrice && (
              <span className="ml-2 text-gray-400 line-through">
                ${product.oldPrice}
              </span>
            )}
          </p>

          <AddToCart product={product} />
        </div>
      </div>

      <div className="mt-8">
        <Button href="/shop">Back to Shop</Button>
      </div>
    </main>
  );
}
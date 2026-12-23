import { Product } from "../types/product";
import { Banner } from "../types/banner";
import { fakeProducts } from "./products";
import { banners as fakeBanners } from "./banners";
import { api, dollars } from "./backend";

// Public data for the showcase pages. Without API_URL the site shows sample data (preview mode).
const CONNECTED = Boolean(process.env.API_URL);
const CACHE = 30; // seconds

type Money = { amount: number };
type BackendCard = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  price: Money;
  compareAtPrice: Money | null;
  availability: "in_stock" | "low_stock" | "out_of_stock" | "made_to_order" | string;
  stockLeft?: number | null;
  brand?: string | null;
  saleEndsAt?: string | null;
  category?: { slug: string; name: string } | null;
  rating: { average: number; count: number };
};
type BackendDetail = BackendCard & {
  description?: string;
  images?: { url: string }[];
  options?: { name: string; values: string[] }[];
  category?: { slug: string; name: string; path?: string[] } | null;
};

export function toProduct(p: BackendCard | BackendDetail): Product {
  const detail = p as BackendDetail;
  const soldOut = p.availability === "out_of_stock";
  const images = detail.images?.map((i) => i.url) ?? (p.image ? [p.image] : []);
  const sizeOption = detail.options?.find((o) => o.name.toLowerCase() === "size");
  return {
    id: p.slug, // the web address of a product is its slug
    name: p.name,
    description: detail.description || undefined,
    brand: p.brand ?? "",
    price: dollars(p.price.amount),
    oldPrice: p.compareAtPrice ? dollars(p.compareAtPrice.amount) : undefined,
    image: images[0] ?? p.image ?? undefined,
    images: images.length ? images : undefined,
    category: (p.category as { name?: string; path?: string[] } | null | undefined)?.name ?? (p.category as { path?: string[] } | null | undefined)?.path?.[0] ?? "",
    sizes: sizeOption?.values ?? [],
    soldOut,
    // Exact stock is private; the backend only tells us a number when it is running low.
    stock: soldOut ? 0 : p.stockLeft ?? 999,
    rating: p.rating?.average ?? 0,
    reviewCount: p.rating?.count ?? 0,
    saleEndsAt: p.saleEndsAt ?? undefined,
  };
}

export async function getProducts(): Promise<Product[]> {
  if (!CONNECTED) return fakeProducts;
  const all: Product[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await api<{ items: BackendCard[]; total: number }>("/products", {
      query: { limit: 100, page },
      revalidate: CACHE,
    });
    all.push(...res.items.map(toProduct));
    if (all.length >= res.total || res.items.length === 0) break;
  }
  return all;
}

export async function getProduct(id: string): Promise<Product | undefined> {
  if (!CONNECTED) return fakeProducts.find((p) => p.id === id);
  try {
    const res = await api<BackendDetail>(`/products/${encodeURIComponent(id)}`, { revalidate: CACHE });
    return toProduct(res);
  } catch (err) {
    if ((err as { status?: number }).status === 404) return undefined;
    throw err;
  }
}

export async function getBanners(): Promise<Banner[]> {
  if (!CONNECTED) return fakeBanners;
  const res = await api<{ items: { id: string; title: string | null; subtitle: string | null; buttonLabel: string | null; link: string | null; image: string | null }[] }>(
    "/content/banner",
    { query: { placement: "home_hero" }, revalidate: CACHE },
  );
  return res.items.map((b) => ({
    id: b.id,
    title: b.title ?? "",
    text: b.subtitle ?? "",
    image: b.image ?? undefined,
    buttonLabel: b.buttonLabel ?? "Shop Now",
    buttonLink: b.link ?? "/shop",
  }));
}

import { Deal, InstagramPost, Testimonial } from "../types/home";
import { Product } from "../types/product";
import { fakeProducts } from "./products";
import { api } from "./backend";
import { getProduct } from "./api";

const CONNECTED = Boolean(process.env.API_URL);

// Sample data, used only in preview mode (no backend).
const fakeDeal: Deal = {
  title: "Deals Of The Month",
  text: "Special prices on selected pieces for a limited time.",
  endsAt: "2026-12-25T23:59:00",
  label: "Holiday Sale",
  discount: "30% OFF",
  buttonLabel: "Buy Now",
  buttonLink: "/shop",
  products: fakeProducts.slice(0, 4),
};
const fakePosts: InstagramPost[] = Array.from({ length: 7 }, (_, i) => ({ id: String(i + 1) }));
const fakeTestimonials: Testimonial[] = [
  { id: "1", name: "James K.", role: "Customer", quote: "You won't regret it. I would like to personally thank you for your outstanding product. Absolutely wonderful!", rating: 5 },
  { id: "2", name: "Amaka O.", role: "Customer", quote: "The fabric quality is amazing and the delivery was quick. I will order again.", rating: 4.5 },
  { id: "3", name: "Tolu A.", role: "Customer", quote: "Beautiful stitching and a perfect fit. Everyone asked where I bought it.", rating: 5 },
];

export async function getDeal(): Promise<Deal | null> {
  if (!CONNECTED) return fakeDeal;
  try {
    const res = await api<{ items: { title: string; text: string | null; label: string | null; discount: string | null; buttonLabel: string | null; buttonLink: string | null; productSlugs: string[]; endsAt: string | null }[] }>(
      "/content/deal",
      { revalidate: 30 },
    );
    const d = res.items[0];
    if (!d || !d.endsAt) return null; // no running deal
    const found = await Promise.all(d.productSlugs.map((s) => getProduct(s).catch(() => undefined)));
    return {
      title: d.title,
      text: d.text ?? "",
      endsAt: d.endsAt,
      label: d.label ?? "",
      discount: d.discount ?? "",
      buttonLabel: d.buttonLabel ?? "Shop Now",
      buttonLink: d.buttonLink ?? "/shop",
      products: found.filter((p): p is Product => Boolean(p)),
    };
  } catch {
    return null;
  }
}

export async function getInstagramPosts(): Promise<InstagramPost[]> {
  if (!CONNECTED) return fakePosts;
  try {
    const res = await api<{ items: { id: string; image: string }[] }>("/content/gallery", { query: { group: "instagram" }, revalidate: 60 });
    return res.items.map((i) => ({ id: i.id, image: i.image }));
  } catch {
    return [];
  }
}

export async function getTestimonials(): Promise<Testimonial[]> {
  if (!CONNECTED) return fakeTestimonials;
  try {
    const res = await api<{ items: { id: string; name: string; role: string | null; quote: string; rating: number; photo: string | null }[] }>("/content/testimonial", { revalidate: 60 });
    return res.items.map((t) => ({ id: t.id, name: t.name, role: t.role ?? "", quote: t.quote, rating: t.rating, photo: t.photo ?? undefined }));
  } catch {
    return [];
  }
}

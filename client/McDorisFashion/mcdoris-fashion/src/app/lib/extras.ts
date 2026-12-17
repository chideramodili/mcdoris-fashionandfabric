import { Deal, InstagramPost, Testimonial } from "../types/home";
import { fakeProducts } from "./products";

const API_URL = process.env.API_URL;

// Temporary fake data. The admin will replace all of it.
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

const fakePosts: InstagramPost[] = Array.from({ length: 7 }, (_, i) => ({
  id: String(i + 1),
}));

const fakeTestimonials: Testimonial[] = [
  {
    id: "1",
    name: "James K.",
    role: "Customer",
    quote:
      "You won't regret it. I would like to personally thank you for your outstanding product. Absolutely wonderful!",
    rating: 5,
  },
  {
    id: "2",
    name: "Amaka O.",
    role: "Customer",
    quote:
      "The fabric quality is amazing and the delivery was quick. I will order again.",
    rating: 4.5,
  },
  {
    id: "3",
    name: "Tolu A.",
    role: "Customer",
    quote:
      "Beautiful stitching and a perfect fit. Everyone asked where I bought it.",
    rating: 5,
  },
];

async function load<T>(path: string, fallback: T): Promise<T> {
  if (!API_URL) return fallback;
  try {
    const response = await fetch(`${API_URL}${path}`, { cache: "no-store" });
    if (!response.ok) return fallback;
    return response.json();
  } catch {
    return fallback;
  }
}

export async function getDeal(): Promise<Deal | null> {
  if (!API_URL) return fakeDeal;
  return load<Deal | null>("/deal", null);
}

export async function getInstagramPosts(): Promise<InstagramPost[]> {
  return API_URL ? load<InstagramPost[]>("/instagram", []) : fakePosts;
}

export async function getTestimonials(): Promise<Testimonial[]> {
  return API_URL
    ? load<Testimonial[]>("/testimonials", [])
    : fakeTestimonials;
}
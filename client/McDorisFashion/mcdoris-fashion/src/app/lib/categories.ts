import { fakeProducts } from "./products";
import { Category } from "../types/category";

// Public list of categories, for the website itself.
export async function getCategories(): Promise<Category[]> {
  const api = process.env.API_URL;

  // No backend yet: build the list from the fake products.
  if (!api) {
    const names = Array.from(new Set(fakeProducts.map((p) => p.category)));
    return names.sort().map((name) => ({
      id: name.toLowerCase().replace(/\s+/g, "-"),
      name,
      showOnHome: true,
    }));
  }

  try {
    const res = await fetch(`${api}/categories`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}
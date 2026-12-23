import { fakeProducts } from "./products";
import { Category } from "../types/category";
import { api } from "./backend";

type Node = { id: string; slug: string; name: string; showOnHome?: boolean };

// Public list of main categories, for the website itself.
export async function getCategories(): Promise<Category[]> {
  if (!process.env.API_URL) {
    const names = Array.from(new Set(fakeProducts.map((p) => p.category)));
    return names.sort().map((name) => ({ id: name.toLowerCase().replace(/\s+/g, "-"), name, showOnHome: true }));
  }
  try {
    const tree = await api<Node[]>("/categories", { revalidate: 60 });
    return tree.map((c) => ({ id: c.slug, name: c.name, showOnHome: c.showOnHome !== false }));
  } catch {
    return [];
  }
}

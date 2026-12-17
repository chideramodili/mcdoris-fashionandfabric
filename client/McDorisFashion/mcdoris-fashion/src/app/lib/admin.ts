import { fakeProducts } from "./products";
import { Product } from "../types/product";
import { Category } from "../types/category";

const API = process.env.NEXT_PUBLIC_API_URL;
const NOT_CONNECTED = "The store backend is not connected yet.";

// True while there is no backend. Screens use it to show a notice.
export const PREVIEW = !API;

export type Admin = { name: string; email?: string };

// What the admin form sends. Rating, review count and sold count are
// worked out by the backend, so they are not here.
export type ProductInput = {
  name: string;
    description?: string;
  brand: string;
  category: string;
  price: number;
  oldPrice?: number;
  stock: number;
  sizes: string[];
  soldOut: boolean;
  image?: string;
  images: string[];
  saleEndsAt?: string;
};

// One helper for every request, so errors are handled in one place.
export async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    credentials: "include",
    cache: "no-store",
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}

export function jsonOptions(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

/* ---------- Login ---------- */

export async function getAdmin(): Promise<Admin | null> {
  if (!API) return { name: "Preview admin" };
  try {
    return await request("/admin/me");
  } catch {
    return null;
  }
}

export async function adminLogin(
  email: string,
  password: string
): Promise<Admin> {
  if (!API) throw new Error(NOT_CONNECTED);
  return request("/admin/login", jsonOptions("POST", { email, password }));
}

export async function adminLogout(): Promise<void> {
  if (!API) return;
  await request("/admin/logout", { method: "POST" }).catch(() => {});
}

/* ---------- Products ---------- */

export async function adminGetProducts(): Promise<Product[]> {
  if (!API) return fakeProducts;
  return request("/products");
}

export async function adminGetProduct(id: string): Promise<Product | null> {
  if (!API) return fakeProducts.find((p) => p.id === id) ?? null;
  try {
    return await request(`/products/${encodeURIComponent(id)}`);
  } catch {
    return null;
  }
}

export async function adminSaveProduct(
  input: ProductInput,
  id?: string
): Promise<void> {
  if (!API) {
    throw new Error(
      "Preview mode: the backend is not connected, so nothing was saved."
    );
  }
  if (id) {
    await request(
      `/admin/products/${encodeURIComponent(id)}`,
      jsonOptions("PUT", input)
    );
  } else {
    await request("/admin/products", jsonOptions("POST", input));
  }
}

export async function adminDeleteProduct(id: string): Promise<void> {
  if (!API) {
    throw new Error(
      "Preview mode: the backend is not connected, so nothing was deleted."
    );
  }
  await request(`/admin/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/* ---------- Categories ---------- */

export async function adminGetCategories(): Promise<Category[]> {
  if (!API) {
    // Preview: build the list from the fake products.
    const names = Array.from(new Set(fakeProducts.map((p) => p.category)));
    return names.sort().map((name) => ({
      id: name.toLowerCase().replace(/\s+/g, "-"),
      name,
      showOnHome: true,
    }));
  }
  return request("/categories");
}

export async function adminAddCategory(name: string): Promise<Category> {
  if (!API) return { id: `new-${Date.now()}`, name, showOnHome: false };
  return request("/admin/categories", jsonOptions("POST", { name }));
}

export async function adminUpdateCategory(
  id: string,
  changes: { name?: string; showOnHome?: boolean }
): Promise<void> {
  if (!API) return;
  await request(
    `/admin/categories/${encodeURIComponent(id)}`,
    jsonOptions("PUT", changes)
  );
}

export async function adminDeleteCategory(id: string): Promise<void> {
  if (!API) return;
  await request(`/admin/categories/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/* ---------- Picture upload ---------- */

// Sends one picture to the backend and returns its web address.
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose a picture file.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Each picture must be smaller than 5 MB.");
  }

  // Preview: show the picture on screen only. It is NOT saved anywhere.
  if (!API) return URL.createObjectURL(file);

  const form = new FormData();
  form.append("file", file);
  const data = await request("/admin/uploads", { method: "POST", body: form });
  return data.url;
}
import { fakeProducts } from "./products";
import { Product } from "../types/product";
import { Category } from "../types/category";
import { api, ApiError, apiBase, dollars, toCents } from "./backend";

const NOT_CONNECTED = "The store backend is not connected yet.";

// True while there is no backend. Screens use it to show a notice.
export const PREVIEW = !process.env.NEXT_PUBLIC_API_URL;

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

/* ---------- Small helpers used by the other admin files ---------- */

// Kept for older code: a plain request that returns the parsed JSON.
export async function request(path: string, options: RequestInit = {}) {
  const method = (options.method ?? "GET") as "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  let body: unknown;
  if (typeof options.body === "string") body = JSON.parse(options.body);
  return api(path, { method, body });
}

export function jsonOptions(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

export const msg = (err: unknown, fallback = "Something went wrong.") => {
  if (err instanceof ApiError) {
    const first = Object.entries(err.fields)[0];
    if (err.status === 422 && first) return `${first[0]}: ${first[1]}`;
    return err.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
};

// Runs a backend call and turns any problem into a plain Error with a readable message.
export async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    throw new Error(msg(err));
  }
}

// Reads every page of an admin list.
export async function listAll<T>(path: string, extra: Record<string, string | number> = {}): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await api<{ items: T[]; total?: number }>(path, { query: { ...extra, limit: 100, page } });
    all.push(...res.items);
    if (res.items.length < 100 || (res.total !== undefined && all.length >= res.total)) break;
  }
  return all;
}

/* ---------- Login ---------- */

export async function getAdmin(): Promise<Admin | null> {
  if (PREVIEW) return { name: "Preview admin" };
  try {
    const res = await api<{ user: { name: string; email: string } }>("/admin/auth/me");
    return { name: res.user.name, email: res.user.email };
  } catch {
    return null;
  }
}

export async function adminLogin(email: string, password: string): Promise<Admin> {
  if (PREVIEW) throw new Error(NOT_CONNECTED);
  try {
    const res = await api<{ user?: { name: string; email: string }; twoFactorRequired?: boolean; challenge?: string }>(
      "/admin/auth/login",
      { method: "POST", body: { email, password } },
    );
    if (!res.user) throw new Error("Two-step sign-in is switched on for this account, which this screen does not support yet.");
    return { name: res.user.name, email: res.user.email };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 400)) throw new Error("Wrong email or password.");
    throw new Error(msg(err, "Could not sign in."));
  }
}

export async function adminLogout(): Promise<void> {
  if (PREVIEW) return;
  await api("/admin/auth/logout", { method: "POST" }).catch(() => {});
}

/* ---------- Products ---------- */

type AdminProductRaw = {
  id: string;
  slug: string;
  name: { en?: string };
  description?: { en?: string };
  category: string;
  status: "draft" | "published" | "archived";
  images: { url: string }[];
  priceCents: number;
  compareAtPriceCents: number | null;
  options: { name: string; values: string[] }[];
  trackStock: boolean;
  stock: number;
  availableStock?: number;
  brand: string | null;
  saleEndsAt: string | null;
  availability: string;
};

function toAdminProduct(p: AdminProductRaw, categoryName: string): Product {
  const sizes = p.options.find((o) => o.name.toLowerCase() === "size")?.values ?? [];
  return {
    id: p.id,
    name: p.name.en ?? "",
    description: p.description?.en || undefined,
    brand: p.brand ?? "",
    price: dollars(p.priceCents),
    oldPrice: p.compareAtPriceCents ? dollars(p.compareAtPriceCents) : undefined,
    image: p.images[0]?.url,
    images: p.images.map((i) => i.url),
    category: categoryName,
    sizes,
    soldOut: p.trackStock && p.stock <= 0,
    stock: p.stock,
    rating: 0,
    reviewCount: 0,
    saleEndsAt: p.saleEndsAt ?? undefined,
  };
}

type AdminCategoryRaw = { id: string; slug: string; name: { en?: string }; parent: string | null; showOnHome?: boolean };

async function rawCategories(): Promise<AdminCategoryRaw[]> {
  return (await api<{ items: AdminCategoryRaw[] }>("/admin/categories")).items;
}

// Products (not archived) with the backend's own ids and slugs. The deal page uses the slugs.
export async function adminProductsRaw(): Promise<AdminProductRaw[]> {
  const all = await listAll<AdminProductRaw>("/admin/products");
  return all.filter((p) => p.status !== "archived");
}

export async function adminGetProducts(): Promise<Product[]> {
  if (PREVIEW) return fakeProducts;
  return call(async () => {
    const [raw, cats] = await Promise.all([adminProductsRaw(), rawCategories()]);
    const names = new Map(cats.map((c) => [c.id, c.name.en ?? ""]));
    return raw.map((p) => toAdminProduct(p, names.get(p.category) ?? ""));
  });
}

export async function adminGetProduct(id: string): Promise<Product | null> {
  if (PREVIEW) return fakeProducts.find((p) => p.id === id) ?? null;
  try {
    const [res, cats] = await Promise.all([api<{ product: AdminProductRaw }>(`/admin/products/${encodeURIComponent(id)}`), rawCategories()]);
    const name = cats.find((c) => c.id === res.product.category)?.name.en ?? "";
    return toAdminProduct(res.product, name);
  } catch {
    return null;
  }
}

export async function adminSaveProduct(input: ProductInput, id?: string): Promise<void> {
  if (PREVIEW) throw new Error("Preview mode: the backend is not connected, so nothing was saved.");
  return call(async () => {
    const cats = await rawCategories();
    const cat = cats.find((c) => (c.name.en ?? "").toLowerCase() === input.category.trim().toLowerCase());
    if (!cat) throw new Error(`Category "${input.category}" was not found. Add it under Categories first.`);

    const images = (input.images.length ? input.images : input.image ? [input.image] : []).map((url) => ({ url }));
    const body: Record<string, unknown> = {
      name: { en: input.name.trim() },
      description: { en: input.description?.trim() ?? "" },
      brand: input.brand.trim() || null,
      category: cat.id,
      priceCents: toCents(input.price),
      compareAtPriceCents: input.oldPrice && input.oldPrice > input.price ? toCents(input.oldPrice) : null,
      options: input.sizes.length ? [{ name: "Size", values: input.sizes }] : [],
      trackStock: true,
      // "Sold out" is saved as a stock of zero.
      stock: input.soldOut ? 0 : Math.max(0, Math.floor(input.stock)),
      images,
      saleEndsAt: input.saleEndsAt ? new Date(input.saleEndsAt).toISOString() : null,
    };
    if (id) {
      await api(`/admin/products/${encodeURIComponent(id)}`, { method: "PATCH", body });
    } else {
      // On a new product, empty "clear" values are simply left out.
      for (const k of ["brand", "compareAtPriceCents", "saleEndsAt"]) if (body[k] === null) delete body[k];
      await api("/admin/products", { method: "POST", body: { ...body, status: "published" } });
    }
  });
}

// The backend hides ("archives") a product instead of erasing it.
export async function adminDeleteProduct(id: string): Promise<void> {
  if (PREVIEW) throw new Error("Preview mode: the backend is not connected, so nothing was deleted.");
  await call(() => api(`/admin/products/${encodeURIComponent(id)}`, { method: "DELETE" }));
}

/* ---------- Categories ---------- */

const toCategory = (c: AdminCategoryRaw): Category => ({ id: c.id, name: c.name.en ?? "", showOnHome: c.showOnHome !== false });

export async function adminGetCategories(): Promise<Category[]> {
  if (PREVIEW) {
    const names = Array.from(new Set(fakeProducts.map((p) => p.category)));
    return names.sort().map((name) => ({ id: name.toLowerCase().replace(/\s+/g, "-"), name, showOnHome: true }));
  }
  return call(async () => (await rawCategories()).map(toCategory));
}

export async function adminAddCategory(name: string): Promise<Category> {
  if (PREVIEW) return { id: `new-${Date.now()}`, name, showOnHome: false };
  return call(async () => {
    const res = await api<{ category: AdminCategoryRaw }>("/admin/categories", { method: "POST", body: { name: { en: name.trim() }, showOnHome: false } });
    return toCategory(res.category);
  });
}

export async function adminUpdateCategory(id: string, changes: { name?: string; showOnHome?: boolean }): Promise<void> {
  if (PREVIEW) return;
  const body: Record<string, unknown> = {};
  if (changes.name !== undefined) body.name = { en: changes.name.trim() };
  if (changes.showOnHome !== undefined) body.showOnHome = changes.showOnHome;
  await call(() => api(`/admin/categories/${encodeURIComponent(id)}`, { method: "PATCH", body }));
}

export async function adminDeleteCategory(id: string): Promise<void> {
  if (PREVIEW) return;
  await call(() => api(`/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE" }));
}

/* ---------- Picture upload ---------- */

// Sends one picture straight to storage and returns its web address.
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose a picture file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Each picture must be smaller than 5 MB.");

  // Preview: show the picture on screen only. It is NOT saved anywhere.
  if (PREVIEW) return URL.createObjectURL(file);

  const base = apiBase();
  const { upload } = await import("@vercel/blob/client");
  // Ask the backend for a one-time permission first (needs the security token).
  const csrf = await fetch(`${base}/auth/csrf`, { credentials: "include", cache: "no-store" })
    .then((r) => r.json())
    .then((d) => d.csrfToken as string);
  try {
    const safeName = file.name.replace(/[^\w\-. ()]/g, "_").slice(-100) || "picture.jpg";
    const blob = await upload(safeName, file, {
      access: "public",
      handleUploadUrl: `${base}/admin/uploads`,
      headers: { "x-csrf-token": csrf },
    });
    return blob.url;
  } catch (err) {
    const text = err instanceof Error ? err.message : "";
    if (/not set up|UPLOADS_NOT_CONFIGURED|503/.test(text)) throw new Error("Picture uploads are not set up on the server yet.");
    throw new Error("Could not upload the picture. Use a JPG, PNG or WebP file under 5 MB.");
  }
}

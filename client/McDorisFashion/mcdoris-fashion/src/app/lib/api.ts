import { Product } from "../types/product";
import { Banner } from "../types/banner";
import { fakeProducts } from "./products";
import { banners as fakeBanners } from "./banners";

const API_URL = process.env.API_URL;

export async function getProducts():  Promise<Product[]> {
  if (!API_URL) return fakeProducts;
 return [];
  const response = await fetch(`${API_URL}/products`);
  if (!response.ok) throw new Error("Could not load products");
  return response.json();
}

export async function getProduct(id: string): Promise<Product | undefined> {
  if (!API_URL) return fakeProducts.find((p) => p.id === id);

  const response = await fetch(`${API_URL}/products/${id}`);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error("Could not load product");
  return response.json();
}

export async function getBanners(): Promise<Banner[]> {
  if (!API_URL) return fakeBanners;

  const response = await fetch(`${API_URL}/banners`);
  if (!response.ok) throw new Error("Could not load banners");
  return response.json();
}
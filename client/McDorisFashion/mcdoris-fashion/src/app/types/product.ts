export type Product = {
  id: string;
  name: string;
  description?: string;
  brand: string;
  price: number;
  oldPrice?: number;
  image?: string;
  images?: string[];
  category: string;
  sizes: string[];
  soldOut: boolean;
  stock: number;
  rating: number;
  reviewCount: number;
  soldCount?: number;
  saleEndsAt?: string;
};
export type Product = {
  id: string;
  name: string;
  brand: string;
  price: number;
  oldPrice?: number;
  image?: string;
  images?: string[];
  category: string;
  sizes: string[];
  colors: string[];
  soldOut: boolean;
  stock: number;
  rating: number;
  reviewCount: number;
  saleEndsAt?: string;
};
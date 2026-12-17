import { Product } from "./product";

export type Deal = {
  title: string;
  text: string;
  endsAt: string;
  label: string;
  discount: string;
  buttonLabel: string;
  buttonLink: string;
  products: Product[];
};

export type InstagramPost = {
  id: string;
  image?: string;
};

export type Testimonial = {
  id: string;
  name: string;
  role: string;
  quote: string;
  rating: number;
  photo?: string;
};
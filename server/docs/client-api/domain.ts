// Hand-written shapes that the generator cannot work out by itself (recursive or content-type specific).
// They match what the server sends: see docs/API_CONTRACT.md section 7.

export interface CategoryNode {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  children: CategoryNode[];
}

/** Info pages such as About, Terms. */
export interface Page { slug: string; title: string | null; body: string | null }

export interface Post {
  slug: string;
  title: string | null;
  excerpt: string | null;
  body: string | null;
  coverImage: string | null;
  author: string | null;
  tags: string[];
  publishedAt: string;
}
/** Blog list entries come without the full body. */
export type PostSummary = Omit<Post, "body">;

export interface Faq { id: string; question: string | null; answer: string | null; group: string | null }
export interface Banner {
  id: string;
  placement: string;
  title: string | null;
  subtitle: string | null;
  buttonLabel: string | null;
  link: string | null;
  image: string | null;
  mobileImage: string | null;
}
export interface GalleryItem { id: string; image: string; caption: string | null; group: string | null }
export interface Job {
  id: string;
  title: string | null;
  description: string | null;
  location: string | null;
  applyEmail: string | null;
  applyUrl: string | null;
  closesAt: string | null;
}

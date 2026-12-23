import { PREVIEW, request, jsonOptions } from "./admin";

/* ---------- Testimonials ---------- */

export type AdminTestimonial = {
  id: string;
  name: string;
  role: string;
  quote: string;
  rating: number;
  photo?: string;
};
export type TestimonialInput = Omit<AdminTestimonial, "id">;

const sampleTestimonials: AdminTestimonial[] = [
  {
    id: "t1",
    name: "Sample Customer",
    role: "Customer",
    quote: "This is a sample review. Replace it with a real one.",
    rating: 5,
  },
];

export async function adminGetTestimonials(): Promise<AdminTestimonial[]> {
  if (PREVIEW) return sampleTestimonials;
  return request("/testimonials");
}

export async function adminSaveTestimonial(
  input: TestimonialInput,
  id?: string
): Promise<AdminTestimonial> {
  if (PREVIEW) return { id: id ?? `new-${Date.now()}`, ...input };
  if (id) {
    return request(
      `/admin/testimonials/${encodeURIComponent(id)}`,
      jsonOptions("PUT", input)
    );
  }
  return request("/admin/testimonials", jsonOptions("POST", input));
}

export async function adminDeleteTestimonial(id: string): Promise<void> {
  if (PREVIEW) return;
  await request(`/admin/testimonials/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/* ---------- Site images ---------- */

export type SiteImages = {
  newsletterLeft?: string;
  newsletterRight?: string;
  login?: string;
  signup?: string;
};

export async function adminGetSiteImages(): Promise<SiteImages> {
  if (PREVIEW) return {};
  return request("/site-images");
}

export async function adminSaveSiteImages(images: SiteImages): Promise<void> {
  if (PREVIEW) return;
  await request("/admin/site-images", jsonOptions("PUT", images));
}
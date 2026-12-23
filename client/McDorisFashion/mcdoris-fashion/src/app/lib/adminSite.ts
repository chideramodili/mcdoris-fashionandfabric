import { PREVIEW, call } from "./admin";
import { api } from "./backend";
import { SITE_IMAGE_GROUPS } from "./siteImages";

type Item<D> = { id: string; data: D; sortOrder: number };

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

type TData = { name: string; role?: string; quote: string; rating: number; photo?: string | null };

const sampleTestimonials: AdminTestimonial[] = [
  { id: "t1", name: "Sample Customer", role: "Customer", quote: "This is a sample review. Replace it with a real one.", rating: 5 },
];

const toT = (i: Item<TData>): AdminTestimonial => ({
  id: i.id,
  name: i.data.name,
  role: i.data.role ?? "",
  quote: i.data.quote,
  rating: i.data.rating,
  photo: i.data.photo ?? undefined,
});

const tData = (t: TestimonialInput): TData => ({
  name: t.name.trim(),
  role: t.role.trim() || undefined,
  quote: t.quote.trim(),
  rating: t.rating,
  photo: t.photo || null,
});

export async function adminGetTestimonials(): Promise<AdminTestimonial[]> {
  if (PREVIEW) return sampleTestimonials;
  return call(async () => (await api<{ items: Item<TData>[] }>("/admin/content/testimonial")).items.map(toT));
}

export async function adminSaveTestimonial(input: TestimonialInput, id?: string): Promise<AdminTestimonial> {
  if (PREVIEW) return { id: id ?? `new-${Date.now()}`, ...input };
  return call(async () => {
    const res = id
      ? await api<{ item: Item<TData> }>(`/admin/content/testimonial/${id}`, { method: "PATCH", body: { data: tData(input) } })
      : await api<{ item: Item<TData> }>("/admin/content/testimonial", { method: "POST", body: { data: tData(input), active: true, sortOrder: Math.floor(Date.now() / 1000) % 10_000 } });
    return toT(res.item);
  });
}

export async function adminDeleteTestimonial(id: string): Promise<void> {
  if (PREVIEW) return;
  await call(() => api(`/admin/content/testimonial/${id}`, { method: "DELETE" }));
}

/* ---------- Site images ---------- */

export type SiteImages = {
  newsletterLeft?: string;
  newsletterRight?: string;
  login?: string;
  signup?: string;
};

type GData = { image: string; group?: string };

async function galleryItems() {
  return (await api<{ items: Item<GData>[] }>("/admin/content/gallery")).items;
}

export async function adminGetSiteImages(): Promise<SiteImages> {
  if (PREVIEW) return {};
  return call(async () => {
    const items = await galleryItems();
    const out: SiteImages = {};
    for (const [key, group] of Object.entries(SITE_IMAGE_GROUPS)) {
      const hit = items.find((i) => i.data.group === group);
      if (hit) out[key as keyof SiteImages] = hit.data.image;
    }
    return out;
  });
}

// Each picture is one gallery item in its own group: change it, add it, or remove it when cleared.
export async function adminSaveSiteImages(images: SiteImages): Promise<void> {
  if (PREVIEW) return;
  await call(async () => {
    const items = await galleryItems();
    for (const [key, group] of Object.entries(SITE_IMAGE_GROUPS)) {
      const wanted = images[key as keyof SiteImages];
      const mine = items.filter((i) => i.data.group === group);
      if (!wanted) {
        for (const m of mine) await api(`/admin/content/gallery/${m.id}`, { method: "DELETE" });
      } else if (mine[0]) {
        if (mine[0].data.image !== wanted) await api(`/admin/content/gallery/${mine[0].id}`, { method: "PATCH", body: { data: { image: wanted, group } } });
      } else {
        await api("/admin/content/gallery", { method: "POST", body: { data: { image: wanted, group }, active: true } });
      }
    }
  });
}

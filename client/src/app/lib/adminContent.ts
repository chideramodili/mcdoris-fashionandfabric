import { PREVIEW, call, adminProductsRaw } from "./admin";
import { api } from "./backend";

type Item<D> = { id: string; data: D; active: boolean; sortOrder: number; endsAt: string | null };
type Loc = { en?: string };
const list = <D,>(kind: string) => api<{ items: Item<D>[] }>(`/admin/content/${kind}`).then((r) => r.items);
const en = (v?: string) => (v && v.trim() ? { en: v.trim() } : undefined);

/* ---------- Banners ---------- */

export type AdminBanner = {
  id: string;
  title: string;
  text: string;
  image?: string;
  buttonLabel: string;
  link: string;
};
export type BannerInput = Omit<AdminBanner, "id">;

type BannerData = { placement: string; title?: Loc; subtitle?: Loc; buttonLabel?: Loc; link?: string | null; image?: string | null };

const sampleBanners: AdminBanner[] = [
  { id: "b1", title: "New season", text: "Fresh styles are here.", buttonLabel: "Shop now", link: "/shop" },
  { id: "b2", title: "Fabrics", text: "Quality fabrics for every occasion.", buttonLabel: "See fabrics", link: "/category/Fabrics" },
];

const toBanner = (i: Item<BannerData>): AdminBanner => ({
  id: i.id,
  title: i.data.title?.en ?? "",
  text: i.data.subtitle?.en ?? "",
  image: i.data.image ?? undefined,
  buttonLabel: i.data.buttonLabel?.en ?? "",
  link: i.data.link ?? "",
});

const bannerData = (b: BannerInput): BannerData => ({
  placement: "home_hero",
  title: en(b.title),
  subtitle: en(b.text),
  buttonLabel: en(b.buttonLabel),
  link: b.link.trim() || null,
  image: b.image || null,
});

export async function adminGetBanners(): Promise<AdminBanner[]> {
  if (PREVIEW) return sampleBanners;
  return call(async () => (await list<BannerData>("banner")).filter((i) => i.data.placement === "home_hero").map(toBanner));
}

export async function adminSaveBanner(input: BannerInput, id?: string): Promise<AdminBanner> {
  if (PREVIEW) return { id: id ?? `new-${Date.now()}`, ...input };
  return call(async () => {
    if (id) {
      const res = await api<{ item: Item<BannerData> }>(`/admin/content/banner/${id}`, { method: "PATCH", body: { data: bannerData(input) } });
      return toBanner(res.item);
    }
    const existing = await list<BannerData>("banner");
    const next = existing.reduce((m, i) => Math.max(m, i.sortOrder), 0) + 1;
    const res = await api<{ item: Item<BannerData> }>("/admin/content/banner", { method: "POST", body: { data: bannerData(input), active: true, sortOrder: next } });
    return toBanner(res.item);
  });
}

export async function adminDeleteBanner(id: string): Promise<void> {
  if (PREVIEW) return;
  await call(() => api(`/admin/content/banner/${id}`, { method: "DELETE" }));
}

// Saves the order the slides should appear in.
export async function adminReorderBanners(ids: string[]): Promise<void> {
  if (PREVIEW) return;
  await call(async () => {
    for (let i = 0; i < ids.length; i++) await api(`/admin/content/banner/${ids[i]}`, { method: "PATCH", body: { sortOrder: i + 1 } });
  });
}

/* ---------- Instagram pictures ---------- */

export type AdminPost = { id: string; image?: string };
type GalleryData = { image: string; group?: string };

export async function adminGetPosts(): Promise<AdminPost[]> {
  if (PREVIEW) return [];
  return call(async () => (await list<GalleryData>("gallery")).filter((i) => i.data.group === "instagram").map((i) => ({ id: i.id, image: i.data.image })));
}

export async function adminAddPost(image: string): Promise<AdminPost> {
  if (PREVIEW) return { id: `new-${Date.now()}-${Math.random()}`, image };
  return call(async () => {
    const res = await api<{ item: Item<GalleryData> }>("/admin/content/gallery", { method: "POST", body: { data: { image, group: "instagram" }, active: true, sortOrder: Math.floor(Date.now() / 1000) % 10_000 } });
    return { id: res.item.id, image: res.item.data.image };
  });
}

export async function adminDeletePost(id: string): Promise<void> {
  if (PREVIEW) return;
  await call(() => api(`/admin/content/gallery/${id}`, { method: "DELETE" }));
}

/* ---------- Deal of the month ---------- */

export type AdminDeal = {
  title: string;
  text: string;
  label: string;
  discount: string;
  buttonLabel: string;
  buttonLink: string;
  endsAt: string; // ISO date
  productIds: string[];
};

type DealData = { title: string; text?: string; label?: string; discount?: string; buttonLabel?: string; buttonLink?: string; productSlugs: string[] };

// Returns null when no deal is running.
export async function adminGetDeal(): Promise<AdminDeal | null> {
  if (PREVIEW) return null;
  try {
    const [deals, products] = await Promise.all([list<DealData>("deal"), adminProductsRaw()]);
    const d = deals[0];
    if (!d) return null;
    const idBySlug = new Map(products.map((p) => [p.slug, p.id]));
    return {
      title: d.data.title,
      text: d.data.text ?? "",
      label: d.data.label ?? "",
      discount: d.data.discount ?? "",
      buttonLabel: d.data.buttonLabel ?? "",
      buttonLink: d.data.buttonLink ?? "",
      endsAt: d.endsAt ?? "",
      productIds: d.data.productSlugs.map((s) => idBySlug.get(s)).filter((x): x is string => Boolean(x)),
    };
  } catch {
    return null;
  }
}

export async function adminSaveDeal(deal: AdminDeal): Promise<void> {
  if (PREVIEW) return;
  await call(async () => {
    const products = await adminProductsRaw();
    const slugById = new Map(products.map((p) => [p.id, p.slug]));
    const clean = (v: string) => (v.trim() ? v.trim() : undefined);
    const data: DealData = {
      title: deal.title.trim(),
      text: clean(deal.text),
      label: clean(deal.label),
      discount: clean(deal.discount),
      buttonLabel: clean(deal.buttonLabel),
      buttonLink: clean(deal.buttonLink),
      productSlugs: deal.productIds.map((id) => slugById.get(id)).filter((x): x is string => Boolean(x)),
    };
    const endsAt = deal.endsAt ? new Date(deal.endsAt).toISOString() : null;
    const existing = await list<DealData>("deal");
    if (existing[0]) {
      await api(`/admin/content/deal/${existing[0].id}`, { method: "PATCH", body: { data, endsAt, active: true } });
    } else {
      await api("/admin/content/deal", { method: "POST", body: { data, endsAt, active: true } });
    }
  });
}

export async function adminEndDeal(): Promise<void> {
  if (PREVIEW) return;
  await call(async () => {
    for (const d of await list<DealData>("deal")) await api(`/admin/content/deal/${d.id}`, { method: "DELETE" });
  });
}

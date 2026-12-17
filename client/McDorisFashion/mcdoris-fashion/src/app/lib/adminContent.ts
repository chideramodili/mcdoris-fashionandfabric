import { PREVIEW, request, jsonOptions } from "./admin";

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

const sampleBanners: AdminBanner[] = [
  {
    id: "b1",
    title: "New season",
    text: "Fresh styles are here.",
    buttonLabel: "Shop now",
    link: "/shop",
  },
  {
    id: "b2",
    title: "Fabrics",
    text: "Quality fabrics for every occasion.",
    buttonLabel: "See fabrics",
    link: "/category/Fabrics",
  },
];

export async function adminGetBanners(): Promise<AdminBanner[]> {
  if (PREVIEW) return sampleBanners;
  return request("/banners");
}

export async function adminSaveBanner(
  input: BannerInput,
  id?: string
): Promise<AdminBanner> {
  if (PREVIEW) return { id: id ?? `new-${Date.now()}`, ...input };
  if (id) {
    return request(
      `/admin/banners/${encodeURIComponent(id)}`,
      jsonOptions("PUT", input)
    );
  }
  return request("/admin/banners", jsonOptions("POST", input));
}

export async function adminDeleteBanner(id: string): Promise<void> {
  if (PREVIEW) return;
  await request(`/admin/banners/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// Saves the order the slides should appear in.
export async function adminReorderBanners(ids: string[]): Promise<void> {
  if (PREVIEW) return;
  await request("/admin/banners/order", jsonOptions("PUT", { ids }));
}

/* ---------- Instagram pictures ---------- */

export type AdminPost = { id: string; image?: string };

export async function adminGetPosts(): Promise<AdminPost[]> {
  if (PREVIEW) return [];
  return request("/instagram");
}

export async function adminAddPost(image: string): Promise<AdminPost> {
  if (PREVIEW) return { id: `new-${Date.now()}-${Math.random()}`, image };
  return request("/admin/instagram", jsonOptions("POST", { image }));
}

export async function adminDeletePost(id: string): Promise<void> {
  if (PREVIEW) return;
  await request(`/admin/instagram/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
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

// Returns null when no deal is running.
export async function adminGetDeal(): Promise<AdminDeal | null> {
  if (PREVIEW) return null;
  try {
    const data = await request("/deal");
    return {
      title: data.title,
      text: data.text,
      label: data.label,
      discount: data.discount,
      buttonLabel: data.buttonLabel,
      buttonLink: data.buttonLink,
      endsAt: data.endsAt,
      productIds: (data.products ?? []).map((p: { id: string }) => p.id),
    };
  } catch {
    return null;
  }
}

export async function adminSaveDeal(deal: AdminDeal): Promise<void> {
  if (PREVIEW) return;
  await request("/admin/deal", jsonOptions("PUT", deal));
}

export async function adminEndDeal(): Promise<void> {
  if (PREVIEW) return;
  await request("/admin/deal", { method: "DELETE" });
}
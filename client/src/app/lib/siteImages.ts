import { api } from "./backend";

export type SiteImages = {
  newsletterLeft?: string;
  newsletterRight?: string;
  login?: string;
  signup?: string;
};

// Each site picture is a gallery item in its own group (so the admin can change it).
export const SITE_IMAGE_GROUPS: Record<keyof SiteImages, string> = {
  newsletterLeft: "siteimg-newsletter-left",
  newsletterRight: "siteimg-newsletter-right",
  login: "siteimg-login",
  signup: "siteimg-signup",
};

export async function getSiteImages(): Promise<SiteImages> {
  if (!process.env.API_URL) return {};
  try {
    const res = await api<{ items: { image: string; group: string | null }[] }>("/content/gallery", { revalidate: 60 });
    const out: SiteImages = {};
    for (const [key, group] of Object.entries(SITE_IMAGE_GROUPS)) {
      const hit = res.items.find((i) => i.group === group);
      if (hit) out[key as keyof SiteImages] = hit.image;
    }
    return out;
  } catch {
    return {};
  }
}

const API_URL = process.env.API_URL;

export type SiteImages = {
  newsletterLeft?: string;
  newsletterRight?: string;
  login?: string;
  signup?: string;
};

export async function getSiteImages(): Promise<SiteImages> {
  if (!API_URL) return {};

  try {
    const response = await fetch(`${API_URL}/site-images`, {
      next: { revalidate: 60 },
    });
    if (!response.ok) return {};
    return response.json();
  } catch {
    return {};
  }
}
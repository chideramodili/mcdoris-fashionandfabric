export const adminCategory = (c: { _id: unknown; slug: string; name: unknown; description?: unknown; parent?: unknown; image?: string | null; sortOrder: number; active: boolean; showOnHome?: boolean }) => ({
  id: String(c._id),
  slug: c.slug,
  name: c.name,
  description: c.description ?? {},
  parent: c.parent ? String(c.parent) : null,
  image: c.image ?? null,
  sortOrder: c.sortOrder,
  active: c.active,
  showOnHome: c.showOnHome ?? true,
});

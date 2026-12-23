import { PREVIEW, call } from "./admin";
import { api } from "./backend";

export type AdminDiscount = {
  id: string;
  code: string;
  percent: number;
  expiresAt?: string; // ISO date, empty = never expires
  active: boolean;
};
export type DiscountInput = Omit<AdminDiscount, "id">;

type Coupon = { id: string; code: string; type: string; percentOff: number | null; endsAt: string | null; active: boolean };

const samples: AdminDiscount[] = [
  { id: "d1", code: "WELCOME10", percent: 10, active: true },
  { id: "d2", code: "SUMMER20", percent: 20, expiresAt: "2026-08-31T23:59:59.000Z", active: true },
];

const toDiscount = (c: Coupon): AdminDiscount => ({ id: c.id, code: c.code, percent: c.percentOff ?? 0, expiresAt: c.endsAt ?? undefined, active: c.active });

export async function adminGetDiscounts(): Promise<AdminDiscount[]> {
  if (PREVIEW) return samples;
  return call(async () => (await api<{ coupons: Coupon[] }>("/admin/coupons")).coupons.filter((c) => c.type === "percent").map(toDiscount));
}

export async function adminSaveDiscount(input: DiscountInput, id?: string): Promise<AdminDiscount> {
  if (PREVIEW) return { id: id ?? `new-${Date.now()}`, ...input };
  return call(async () => {
    const endsAt = input.expiresAt ? new Date(input.expiresAt).toISOString() : null;
    // The code itself cannot change after it is created.
    const res = id
      ? await api<{ coupon: Coupon }>(`/admin/coupons/${encodeURIComponent(id)}`, { method: "PATCH", body: { percentOff: Math.round(input.percent), endsAt, active: input.active } })
      : await api<{ coupon: Coupon }>("/admin/coupons", { method: "POST", body: { code: input.code.trim(), type: "percent", percentOff: Math.round(input.percent), ...(endsAt && { endsAt }), active: input.active } });
    return toDiscount(res.coupon);
  });
}

export async function adminDeleteDiscount(id: string): Promise<void> {
  if (PREVIEW) return;
  await call(() => api(`/admin/coupons/${encodeURIComponent(id)}`, { method: "DELETE" }));
}

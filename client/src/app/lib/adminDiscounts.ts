import { PREVIEW, request, jsonOptions } from "./admin";

export type AdminDiscount = {
  id: string;
  code: string;
  percent: number;
  expiresAt?: string; // ISO date, empty = never expires
  active: boolean;
};
export type DiscountInput = Omit<AdminDiscount, "id">;

const samples: AdminDiscount[] = [
  { id: "d1", code: "WELCOME10", percent: 10, active: true },
  {
    id: "d2",
    code: "SUMMER20",
    percent: 20,
    expiresAt: "2026-08-31T23:59:59.000Z",
    active: true,
  },
];

export async function adminGetDiscounts(): Promise<AdminDiscount[]> {
  if (PREVIEW) return samples;
  return request("/admin/discounts");
}

export async function adminSaveDiscount(
  input: DiscountInput,
  id?: string
): Promise<AdminDiscount> {
  if (PREVIEW) return { id: id ?? `new-${Date.now()}`, ...input };
  if (id) {
    return request(
      `/admin/discounts/${encodeURIComponent(id)}`,
      jsonOptions("PUT", input)
    );
  }
  return request("/admin/discounts", jsonOptions("POST", input));
}

export async function adminDeleteDiscount(id: string): Promise<void> {
  if (PREVIEW) return;
  await request(`/admin/discounts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
import { FREE_SHIPPING_FROM, SHIPPING_FLAT } from "./settings";

const API = process.env.NEXT_PUBLIC_API_URL;

// Temporary demo codes, used only while there is no backend.
const demoCodes: Record<string, { percent: number; expired: boolean }> = {
  WELCOME10: { percent: 10, expired: false },
  SUMMER20: { percent: 20, expired: true },
};

// Returns the discount percent, or throws an Error with a message to show.
export async function checkDiscount(code: string): Promise<number> {
  const clean = code.trim().toUpperCase();
  if (!clean) throw new Error("Please enter a discount code.");

  // No backend yet: use the demo codes.
  if (!API) {
    const found = demoCodes[clean];
    if (!found) throw new Error("This discount code is not valid.");
    if (found.expired) throw new Error("This discount code has expired.");
    return found.percent;
  }

  // Backend: it decides if the code is valid or expired.
  const res = await fetch(`${API}/discounts/${encodeURIComponent(clean)}`);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || "This discount code is not valid.");
  }
  return Number(data.percent);
}

export function getShippingCost(country: string, subtotal: number): number {
  void country; // shipping is the same for every country for now
  if (subtotal >= FREE_SHIPPING_FROM) return 0;
  return SHIPPING_FLAT;
}
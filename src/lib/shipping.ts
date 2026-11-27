import type { ShippingSettings } from "./settings";

export type ShippingRate = { id: string; label: string; priceCents: number; estimatedDays: string | null; type: "shipping" | "pickup"; free: boolean };

export function totalWeightOunces(lines: { quantity: number; weightOunces?: number | null }[], defaultOunces: number): number {
  return lines.reduce((sum, l) => sum + (l.weightOunces && l.weightOunces > 0 ? l.weightOunces : defaultOunces) * l.quantity, 0);
}

export type RateResult = { rates: ShippingRate[]; problem?: "NO_ZONE" | "TOO_HEAVY" };

/**
 * Flat-rate shipping by destination zone and total weight. This is the launch approach; live USPS rates can
 * replace this function later without changing the API (same rate shape).
 */
export function ratesFor(cfg: ShippingSettings, country: string, weightOunces: number, itemsSubtotalCents: number): RateResult {
  const rates: ShippingRate[] = [];
  if (cfg.pickup.enabled) rates.push({ id: "pickup", label: cfg.pickup.label, priceCents: 0, estimatedDays: null, type: "pickup", free: true });

  const c = country.toUpperCase();
  const zone = cfg.zones.find((z) => z.countries.includes(c)) ?? cfg.zones.find((z) => z.countries.includes("*"));
  if (!zone) return { rates, problem: "NO_ZONE" };

  const bracket = zone.brackets.find((b) => weightOunces <= b.upToOunces);
  if (!bracket) return { rates, problem: "TOO_HEAVY" };

  const free = cfg.freeShippingOverCents !== null && itemsSubtotalCents >= cfg.freeShippingOverCents && cfg.freeShippingZoneIds.includes(zone.id);
  rates.unshift({
    id: `zone:${zone.id}`,
    label: free ? `Free shipping (${zone.name})` : `Standard shipping (${zone.name})`,
    priceCents: free ? 0 : bracket.priceCents + cfg.handlingCents,
    estimatedDays: zone.estimatedDays || null,
    type: "shipping",
    free,
  });
  return { rates };
}

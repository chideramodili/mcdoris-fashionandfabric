import type { TaxSettings } from "./settings";

export type TaxResult = { amountCents: number; rateBasisPoints: number; label: string };

/**
 * Sales tax from the settings. Charged only on US orders shipped to a listed state (or picked up in the store's own state).
 * Rounded half up to the cent. Everything is integer cents.
 */
export function computeTax(
  cfg: TaxSettings,
  o: { country: string; state: string; itemsCents: number; shippingCents: number; isPickup: boolean; storeState: string },
): TaxResult {
  const none = { amountCents: 0, rateBasisPoints: 0, label: cfg.label };
  if (!cfg.enabled) return none;
  const state = (o.isPickup ? o.storeState : o.state).trim().toUpperCase();
  if (!o.isPickup && o.country.toUpperCase() !== "US") return none;
  if (!cfg.states.includes(state)) return none;
  const taxable = o.itemsCents + (cfg.taxShipping ? o.shippingCents : 0);
  return { amountCents: Math.floor((taxable * cfg.rateBasisPoints + 5000) / 10000), rateBasisPoints: cfg.rateBasisPoints, label: cfg.label };
}

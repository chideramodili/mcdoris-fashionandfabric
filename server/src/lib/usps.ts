import { getEnv } from "./env";
import type { ShippingSettings } from "./settings";
import type { ShippingRate } from "./shipping";

/**
 * Live USPS domestic prices. UNVERIFIED against the real USPS service (needs the client's USPS developer
 * credentials): the request follows USPS's published examples and the response is read defensively.
 * Any failure returns null and the caller falls back to the flat-rate table, so checkout never breaks.
 */

type Token = { value: string; expiresAt: number };
let token: Token | null = null;
const cache = new Map<string, { at: number; rates: ShippingRate[] }>();
const CACHE_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 6000;

export function resetUspsCache(): void {
  token = null;
  cache.clear();
}

async function timedFetch(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
}

async function getToken(): Promise<string> {
  const env = getEnv();
  if (token && token.expiresAt > Date.now() + 60_000) return token.value;
  const res = await timedFetch(`${env.USPS_API_BASE}/oauth2/v3/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: env.USPS_CLIENT_ID, client_secret: env.USPS_CLIENT_SECRET, grant_type: "client_credentials" }),
  });
  if (!res.ok) throw new Error(`USPS token request failed (${res.status})`);
  const data = (await res.json()) as { access_token?: string; expires_in?: number | string };
  if (!data.access_token) throw new Error("USPS token response had no access_token");
  token = { value: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) || 1800) * 1000 };
  return token.value;
}

/** Reads the price (dollars) out of a base-rates response, tolerating the shapes USPS documents. */
export function parseUspsPrice(data: unknown): number | null {
  const d = data as { totalBasePrice?: unknown; totalPrice?: unknown; price?: unknown; rates?: { price?: unknown }[]; rateOptions?: { totalPrice?: unknown; totalBasePrice?: unknown }[] };
  const candidates = [d?.totalBasePrice, d?.totalPrice, d?.price, d?.rates?.[0]?.price, d?.rateOptions?.[0]?.totalPrice, d?.rateOptions?.[0]?.totalBasePrice];
  for (const c of candidates) {
    const n = typeof c === "string" ? Number(c) : c;
    if (typeof n === "number" && Number.isFinite(n) && n > 0 && n < 10_000) return n;
  }
  return null;
}

function mockCents(ounces: number, mailClass: string): number {
  const lb = Math.ceil(ounces / 16);
  return (mailClass === "PRIORITY_MAIL" ? 900 : 650) + 120 * lb;
}

/** Live rates for a US destination, or null when live pricing is off or unavailable (use the flat table). */
export async function liveRates(cfg: ShippingSettings, country: string, postalCode: string | undefined, weightOunces: number): Promise<ShippingRate[] | null> {
  if (!cfg.live.enabled || country.toUpperCase() !== "US") return null;
  const env = getEnv();
  const provider = env.SHIPPING_PROVIDER;
  if (provider === "none") return null;
  const zip = (postalCode ?? "").trim().slice(0, 5);
  if (!/^\d{5}$/.test(zip)) return null;
  if (weightOunces > 70 * 16) return null; // USPS parcel limit

  const key = `${provider}|${cfg.live.originPostalCode}|${zip}|${Math.ceil(weightOunces)}|${JSON.stringify(cfg.live.package)}|${cfg.live.markupCents}|${cfg.live.services.map((s) => s.mailClass).join(",")}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rates;

  const rates: ShippingRate[] = [];
  try {
    for (const svc of cfg.live.services) {
      let cents: number | null;
      if (provider === "mock") cents = mockCents(weightOunces, svc.mailClass);
      else {
        const res = await timedFetch(`${env.USPS_API_BASE}/prices/v3/base-rates/search`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await getToken()}` },
          body: JSON.stringify({
            originZIPCode: cfg.live.originPostalCode,
            destinationZIPCode: zip,
            weight: Math.max(0.1, Math.round((weightOunces / 16) * 100) / 100),
            length: cfg.live.package.lengthIn,
            width: cfg.live.package.widthIn,
            height: cfg.live.package.heightIn,
            mailClass: svc.mailClass,
            processingCategory: "MACHINABLE",
            destinationEntryFacilityType: "NONE",
            rateIndicator: "SP",
            priceType: "RETAIL",
            mailingDate: new Date().toISOString().slice(0, 10),
          }),
        });
        if (res.status === 401) token = null;
        if (!res.ok) throw new Error(`USPS price request failed (${res.status})`);
        const dollars = parseUspsPrice(await res.json());
        cents = dollars === null ? null : Math.round(dollars * 100);
      }
      if (cents === null) throw new Error("USPS response had no usable price");
      rates.push({ id: `usps:${svc.mailClass}`, label: svc.label, priceCents: cents + cfg.live.markupCents, estimatedDays: svc.estimatedDays || null, type: "shipping", free: false });
    }
  } catch (e) {
    console.error("Live shipping rates unavailable, using flat rates:", e instanceof Error ? e.message : e);
    return null;
  }
  cache.set(key, { at: Date.now(), rates });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return rates;
}

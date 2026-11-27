/** All money is integer cents in USD. Never use floating point dollars for calculation. */
export type Money = { amount: number; currency: "USD" };

export function money(amount: number): Money {
  assertCents(amount);
  return { amount, currency: "USD" };
}

export function assertCents(n: number): void {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`Invalid money amount (must be a non-negative integer of cents): ${n}`);
  }
}

/** Parse "25", "25.5" or "$1,250.00" into cents. Returns null if invalid. */
export function parseDollars(input: string): number | null {
  const cleaned = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole = "0", frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function formatUSD(cents: number): string {
  assertCents(cents);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

/** Percentage of an amount, rounded half up to the nearest cent. */
export function percentOf(cents: number, percent: number): number {
  assertCents(cents);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new RangeError("percent must be 0-100");
  return Math.floor((cents * percent * 100 + 5000) / 10000);
}

/** Price after a percentage discount. */
export function applyDiscount(cents: number, percent: number): number {
  return cents - percentOf(cents, percent);
}

/** Quantity (possibly fractional yards) times unit price, rounded half up to the cent. */
export function lineTotal(unitCents: number, quantity: number): number {
  assertCents(unitCents);
  if (!Number.isFinite(quantity) || quantity <= 0) throw new RangeError("quantity must be positive");
  return Math.round(unitCents * quantity);
}

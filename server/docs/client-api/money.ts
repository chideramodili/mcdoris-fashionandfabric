/** Prices come as whole cents: { amount: 4550, currency: "USD" } means $45.50. Use this to show them. */
export function formatMoney(m: { amount: number; currency: string }, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: m.currency }).format(m.amount / 100);
}

/** Dollars typed by a person (e.g. "45.50") to cents, for admin forms. */
export function dollarsToCents(value: string | number): number {
  return Math.round(Number(value) * 100);
}

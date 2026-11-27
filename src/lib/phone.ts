/**
 * Turns what a customer typed into an international number ("+13015550100"), or null if it cannot be one.
 * Numbers without a country code are assumed to be US/Canada (10 digits, or 11 starting with 1).
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+") || trimmed.startsWith("00")) {
    const intl = trimmed.startsWith("00") ? digits.slice(2) : digits;
    return /^[1-9]\d{7,14}$/.test(intl) ? `+${intl}` : null;
  }
  if (digits.length === 10 && /^[2-9]/.test(digits)) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1") && /^[2-9]/.test(digits.slice(1))) return `+${digits}`;
  return null;
}

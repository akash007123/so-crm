/**
 * Centralized Indian Rupee (INR) currency formatting utilities.
 * Uses the Indian numbering system (en-IN): e.g. ₹1,000, ₹1,00,000, ₹15,00,000.
 */

export const CRM_CURRENCY_CODE = 'INR';
export const CRM_CURRENCY_SYMBOL = '₹';

export function formatINR(
  amount: number | string | null | undefined,
  options?: { maximumFractionDigits?: number; minimumFractionDigits?: number }
): string {
  const numericValue = Number(amount);
  const safeValue = Number.isFinite(numericValue) ? numericValue : 0;
  const maxFrac = options?.maximumFractionDigits ?? (Number.isInteger(safeValue) ? 0 : 2);
  const minFrac = options?.minimumFractionDigits ?? 0;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  }).format(safeValue);
}

export function formatINRCompact(amount: number | string | null | undefined): string {
  const numericValue = Number(amount);
  const value = Number.isFinite(numericValue) ? numericValue : 0;
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  }
  return formatINR(value, { maximumFractionDigits: 0 });
}

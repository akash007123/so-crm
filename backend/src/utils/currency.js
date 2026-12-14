export const DEFAULT_CURRENCY = 'INR';

export function formatINR(amount, { maximumFractionDigits } = {}) {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  const maxFrac =
    typeof maximumFractionDigits === 'number'
      ? maximumFractionDigits
      : Number.isInteger(safe)
        ? 0
        : 2;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  }).format(safe);
}

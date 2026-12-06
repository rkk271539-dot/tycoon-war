/**
 * Number, currency (₹), percentage, and calendar formatting.
 */

export function formatMoney(amount, mode = 'MK', decimals = 2) {
  if (!Number.isFinite(amount)) return '₹0';
  const sign = amount < 0 ? '-' : '';
  const n = Math.abs(amount);
  if (mode === 'LC') {
    if (n >= 1e7) return `${sign}₹${(n / 1e7).toFixed(decimals)} Cr`;
    if (n >= 1e5) return `${sign}₹${(n / 1e5).toFixed(n >= 1e6 ? 1 : 2)} L`;
    if (n >= 1e3) return `${sign}₹${(n / 1e3).toFixed(0)}K`;
    return `${sign}₹${n.toFixed(0)}`;
  }
  if (n >= 1e9) return `${sign}₹${(n / 1e9).toFixed(decimals)}B`;
  if (n >= 1e6) return `${sign}₹${(n / 1e6).toFixed(decimals)}M`;
  if (n >= 1e3) return `${sign}₹${(n / 1e3).toFixed(0)}K`;
  return `${sign}₹${n.toFixed(0)}`;
}

export function formatSignedMoney(amount, mode = 'MK') {
  return (amount >= 0 ? '+' : '') + formatMoney(amount, mode);
}

export function formatPrice(price) {
  if (!Number.isFinite(price)) return '₹0.00';
  return '₹' + price.toFixed(2);
}

export function formatPct(fraction, decimals = 0) {
  return (fraction * 100).toFixed(decimals) + '%';
}

export function formatSignedPct(fraction, decimals = 1) {
  const v = fraction * 100;
  return `${v >= 0 ? '+' : ''}${v.toFixed(decimals)}%`;
}

export function formatRatio(ratio) {
  if (!Number.isFinite(ratio)) return '0.00x';
  return ratio.toFixed(2) + 'x';
}

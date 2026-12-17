import type { Currency, Program, Rates } from '../types';

const INT = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

/** Học phí cả chương trình, theo tiền tệ gốc. */
export function tuitionTotal(p: Program): number | null {
  if (p.tuition == null) return null;
  if (p.tuitionBasis === 'total') return p.tuition;
  if (p.durationMonths == null) return null;
  return (p.tuition * p.durationMonths) / 12;
}

/** Sinh hoạt phí cả chương trình, theo tiền tệ gốc. */
export function livingTotal(p: Program): number | null {
  if (p.livingPerMonth == null || p.durationMonths == null) return null;
  return p.livingPerMonth * p.durationMonths;
}

export function toUSD(amount: number, currency: Currency, rates: Rates): number {
  return amount * (rates[currency] ?? 1);
}

/** Tổng chi phí quy ra USD; null nếu thiếu dữ liệu cần thiết. */
export function programCostUSD(p: Program, rates: Rates, includeLiving: boolean): number | null {
  const tuition = tuitionTotal(p);
  if (tuition == null) return null;
  let total = tuition;
  if (includeLiving) {
    const living = livingTotal(p);
    if (living == null) return null;
    total += living;
  }
  return toUSD(total, p.currency, rates);
}

export function formatNumber(n: number): string {
  return INT.format(Math.round(n));
}

/** "$44.390" cho USD, "19.300 EUR" cho tiền tệ khác. */
export function formatMoney(amount: number | null | undefined, currency: Currency = 'USD'): string {
  if (amount == null || !Number.isFinite(amount)) return '';
  return currency === 'USD' ? `$${formatNumber(amount)}` : `${formatNumber(amount)} ${currency}`;
}

/**
 * Đọc số tiền người dùng gõ: bỏ dấu chấm, phẩm, khoảng trắng phân tách hàng nghìn.
 * Trả về null cho ô trống, NaN cho nội dung không phải số.
 */
export function parseAmount(text: string): number | null {
  const t = text.trim();
  if (t === '') return null;
  if (!/^[\d.,\s]+$/.test(t)) return Number.NaN;
  const digits = t.replace(/[.,\s]/g, '');
  return digits === '' ? Number.NaN : Number(digits);
}

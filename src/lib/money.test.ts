import { describe, expect, it } from 'vitest';
import { SEED_PROGRAMS } from '../data/seed';
import { formatMoney, livingTotal, parseAmount, programCostUSD, tuitionTotal } from './money';
import { DEFAULT_RATES } from './validate';

const byId = (id: string) => SEED_PROGRAMS.find((p) => p.id === id)!;

describe('money', () => {
  it('quy học phí theo năm ra cả chương trình', () => {
    expect(tuitionTotal(byId('p-bocconi-dsba'))).toBe(38600);
    expect(tuitionTotal(byId('p-ubc-mban'))).toBe(72534);
    expect(tuitionTotal({ ...byId('p-bocconi-dsba'), durationMonths: null })).toBeNull();
  });

  it('khớp với cột chi phí của bảng tính', () => {
    expect(Math.round(programCostUSD(byId('p-bocconi-dsba'), DEFAULT_RATES, false)!)).toBe(44390);
    expect(Math.round(programCostUSD(byId('p-ese-ie'), DEFAULT_RATES, false)!)).toBe(24150);
    expect(Math.round(programCostUSD(byId('p-warwick-baai'), DEFAULT_RATES, false)!)).toBe(53200);
    expect(Math.round(programCostUSD(byId('p-ubc-mban'), DEFAULT_RATES, false)!)).toBe(52950);
  });

  it('chỉ cộng sinh hoạt phí khi có đủ dữ liệu', () => {
    const p = { ...byId('p-ese-ie'), livingPerMonth: 1200 };
    expect(livingTotal(p)).toBe(14400);
    expect(Math.round(programCostUSD(p, DEFAULT_RATES, true)!)).toBe(Math.round((21000 + 14400) * 1.15));
    expect(programCostUSD(byId('p-ese-ie'), DEFAULT_RATES, true)).toBeNull();
  });

  it('định dạng và đọc số tiền', () => {
    expect(formatMoney(44390)).toBe('$44.390');
    expect(formatMoney(19300, 'EUR')).toBe('19.300 EUR');
    expect(formatMoney(null)).toBe('');
    expect(parseAmount('19.300')).toBe(19300);
    expect(parseAmount('72,534')).toBe(72534);
    expect(parseAmount(' 3 000 ')).toBe(3000);
    expect(parseAmount('')).toBeNull();
    expect(Number.isNaN(parseAmount('abc'))).toBe(true);
  });
});

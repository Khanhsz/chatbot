import { describe, expect, it } from 'vitest';
import { daysBetween, formatDate, formatMonthKey, isISODate, parseISODate, relativeDays, todayISO } from './dates';

describe('dates', () => {
  it('lấy ngày theo giờ máy, không theo UTC', () => {
    expect(todayISO(new Date(2026, 11, 17, 23, 59))).toBe('2026-12-17');
    expect(todayISO(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
  });

  it('kiểm tra ngày hợp lệ', () => {
    expect(isISODate('2028-02-29')).toBe(true);
    expect(isISODate('2027-02-29')).toBe(false);
    expect(isISODate('2027-13-01')).toBe(false);
    expect(isISODate('31/03/2027')).toBe(false);
    expect(parseISODate('2027-10-29')).toEqual({ y: 2027, m: 10, d: 29 });
  });

  it('đếm ngày giữa hai mốc', () => {
    expect(daysBetween('2026-12-17', '2027-03-31')).toBe(104);
    expect(daysBetween('2026-12-17', '2027-10-29')).toBe(316);
    expect(daysBetween('2027-03-31', '2027-03-30')).toBe(-1);
    expect(Number.isNaN(daysBetween('x', '2027-01-01'))).toBe(true);
  });

  it('định dạng kiểu Việt Nam', () => {
    expect(formatDate('2027-03-31')).toBe('31/03/2027');
    expect(formatDate(null)).toBe('');
    expect(formatMonthKey('2028-01')).toBe('Tháng 1/2028');
    expect(relativeDays(0)).toBe('hôm nay');
    expect(relativeDays(1)).toBe('ngày mai');
    expect(relativeDays(104)).toBe('còn 104 ngày');
    expect(relativeDays(-3)).toBe('quá hạn 3 ngày');
  });
});

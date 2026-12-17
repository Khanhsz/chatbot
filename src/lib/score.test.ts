import { describe, expect, it } from 'vitest';
import { SEED_PROGRAMS } from '../data/seed';
import type { Program } from '../types';
import { DEFAULT_WEIGHTS, scorePrograms } from './score';
import { DEFAULT_RATES } from './validate';

const base = SEED_PROGRAMS[0];
const make = (id: string, extra: Partial<Program>): Program => ({ ...base, id, ...extra });

describe('scorePrograms', () => {
  it('bỏ qua chương trình đã từ chối hoặc bỏ qua', () => {
    const progs = SEED_PROGRAMS.map((p, i) => (i < 2 ? { ...p, status: 'skipped' as const } : p));
    expect(scorePrograms(progs, DEFAULT_RATES, DEFAULT_WEIGHTS).rows).toHaveLength(SEED_PROGRAMS.length - 2);
  });

  it('chi phí thấp và được ở lại lâu thì điểm cao hơn', () => {
    const cheap = make('a', { tuition: 1000, tuitionBasis: 'total', workMonths: 36, durationMonths: 12 });
    const pricey = make('b', { tuition: 9000, tuitionBasis: 'total', workMonths: 12, durationMonths: 12 });
    const { rows } = scorePrograms([pricey, cheap], DEFAULT_RATES, DEFAULT_WEIGHTS);
    expect(rows[0].program.id).toBe('a');
    expect(rows[0].parts.cost).toBe(1);
    expect(rows[1].parts.cost).toBe(0);
    expect(rows[0].parts.duration).toBe(1);
  });

  it('thiếu dữ liệu thì tiêu chí đó được 0 và được liệt kê', () => {
    const a = make('a', { workMonths: null });
    const b = make('b', { workMonths: 24 });
    const row = scorePrograms([a, b], DEFAULT_RATES, DEFAULT_WEIGHTS).rows.find((r) => r.program.id === 'a')!;
    expect(row.parts.work).toBeNull();
    expect(row.missing).toEqual(['work']);
  });

  it('ưu tiên dùng thang cố định', () => {
    const rows = scorePrograms(
      [make('h', { priority: 'high' }), make('n', { priority: null }), make('l', { priority: 'low' })],
      DEFAULT_RATES,
      { cost: 0, work: 0, duration: 0, priority: 1 },
    ).rows;
    expect(rows.map((r) => [r.program.id, r.score])).toEqual([
      ['h', 100],
      ['n', 50],
      ['l', 0],
    ]);
  });

  it('chỉ tính sinh hoạt phí khi mọi chương trình đều có', () => {
    expect(scorePrograms(SEED_PROGRAMS, DEFAULT_RATES, DEFAULT_WEIGHTS).includeLiving).toBe(false);
    const all = SEED_PROGRAMS.map((p) => ({ ...p, livingPerMonth: 1000 }));
    expect(scorePrograms(all, DEFAULT_RATES, DEFAULT_WEIGHTS).includeLiving).toBe(true);
  });

  it('mọi trọng số bằng 0 thì không có điểm', () => {
    const { rows, totalWeight } = scorePrograms(SEED_PROGRAMS, DEFAULT_RATES, { cost: 0, work: 0, duration: 0, priority: 0 });
    expect(totalWeight).toBe(0);
    expect(rows.every((r) => r.score === null)).toBe(true);
  });

  it('điểm nằm trong 0–100', () => {
    for (const r of scorePrograms(SEED_PROGRAMS, DEFAULT_RATES, DEFAULT_WEIGHTS).rows) {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });
});

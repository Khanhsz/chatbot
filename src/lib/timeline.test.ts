import { describe, expect, it } from 'vitest';
import { SEED_PROGRAMS, seedData } from '../data/seed';
import { abbreviate, monthRows, nextDeadline, nextTask, shortLabel } from './timeline';

describe('timeline', () => {
  it('viết tắt tên chương trình', () => {
    expect(abbreviate('MSc Data Science and Business Analytics')).toBe('DSBA');
    expect(abbreviate('MSc Economic and Social Sciences')).toBe('ESS');
    expect(abbreviate('Master of Management Analytics')).toBe('MA');
  });

  it('chỉ thêm viết tắt khi trường có hơn một chương trình', () => {
    expect(shortLabel(SEED_PROGRAMS[0], SEED_PROGRAMS)).toBe('Bocconi DSBA');
    expect(shortLabel(SEED_PROGRAMS[2], SEED_PROGRAMS)).toBe('Erasmus (ESE)');
  });

  it('tìm việc và hạn nộp tiếp theo', () => {
    const data = seedData();
    expect(nextTask(data, '2026-12-17')!.task.id).toBe('t-ielts-1');
    expect(nextTask(data, '2026-12-17')!.days).toBe(104);
    expect(nextDeadline(data, '2026-12-17')!.program.school).toBe('Bocconi');
  });

  it('nhóm theo tháng, bỏ hạn đã qua nhưng giữ việc quá hạn', () => {
    const data = seedData();
    const rows = monthRows(data, '2027-11-01');
    expect(rows[0].key).toBe('2027-03');
    expect(rows[0].tasks.map((t) => t.task.id)).toEqual(['t-ielts-1', 't-portfolio']);
    expect(rows.find((r) => r.key === '2027-10')!.deadlines).toHaveLength(0);
    const jan = rows.find((r) => r.key === '2028-01')!;
    expect(jan.deadlines.map((d) => d.label)).toEqual([
      "Northeastern (D'Amore-McKim)",
      'Rochester (Simon)',
      'Boston University (Questrom)',
      'UBC (Sauder)',
      'Toronto (Rotman)',
      'Warwick (WBS)',
    ]);
  });
});

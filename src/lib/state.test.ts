import { describe, expect, it } from 'vitest';
import { seedData } from '../data/seed';
import { HISTORY_LIMIT, reducer, type History } from './state';

const at = '2027-01-01T00:00:00.000Z';
const start = (): History => ({ past: [], present: seedData() });

describe('reducer', () => {
  it('đánh dấu việc đã xong và hoàn tác được', () => {
    let h = reducer(start(), { type: 'task/toggle', id: 't-ielts-1', at });
    expect(h.present.tasks.find((t) => t.id === 't-ielts-1')!.done).toBe(true);
    expect(h.present.updatedAt).toBe(at);
    expect(h.past).toHaveLength(1);
    h = reducer(h, { type: 'undo', at: '2027-01-02T00:00:00.000Z' });
    expect(h.present.tasks.find((t) => t.id === 't-ielts-1')!.done).toBe(false);
    expect(h.past).toHaveLength(0);
    expect(h.present.updatedAt).toBe('2027-01-02T00:00:00.000Z');
  });

  it('thêm, sửa và xoá chương trình', () => {
    const p = { ...seedData().programs[0], id: 'p-new', school: 'Mới' };
    let h = reducer(start(), { type: 'program/save', program: p, at });
    expect(h.present.programs.at(-1)!.school).toBe('Mới');
    h = reducer(h, { type: 'program/save', program: { ...p, school: 'Đã sửa' }, at });
    expect(h.present.programs.filter((x) => x.id === 'p-new')).toHaveLength(1);
    expect(h.present.programs.at(-1)!.school).toBe('Đã sửa');
    h = reducer(h, { type: 'program/delete', id: 'p-new', at });
    expect(h.present.programs.some((x) => x.id === 'p-new')).toBe(false);
    expect(h.past).toHaveLength(3);
  });

  it('cài đặt không vào lịch sử hoàn tác', () => {
    const h = reducer(start(), { type: 'weights/set', weights: { cost: 5, work: 0, duration: 0, priority: 0 }, at });
    expect(h.past).toHaveLength(0);
    expect(h.present.weights.cost).toBe(5);
    const r = reducer(h, { type: 'rates/set', rates: { USD: 3, EUR: 1.2, GBP: 1.4, CAD: 0.7 }, at });
    expect(r.present.rates.USD).toBe(1);
  });

  it('giới hạn lịch sử', () => {
    let h = start();
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) h = reducer(h, { type: 'task/toggle', id: 't-ielts-1', at });
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });

  it('dữ liệu từ thiết bị khác xoá lịch sử hoàn tác', () => {
    let h = reducer(start(), { type: 'task/toggle', id: 't-ielts-1', at });
    const remote = { ...seedData(), intake: 'Mùa xuân 2029' };
    h = reducer(h, { type: 'remote/adopt', data: remote, at });
    expect(h.past).toHaveLength(0);
    expect(h.present).toBe(remote);
  });

  it('hoàn tác khi không còn lịch sử thì giữ nguyên', () => {
    const s = start();
    expect(reducer(s, { type: 'undo', at })).toBe(s);
  });
});

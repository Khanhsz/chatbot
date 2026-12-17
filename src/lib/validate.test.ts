import { describe, expect, it } from 'vitest';
import { seedData } from '../data/seed';
import { parseAppData, safeLink, sameContent, stableStringify } from './validate';

describe('parseAppData', () => {
  it('giữ nguyên dữ liệu mẫu', () => {
    const seed = seedData();
    expect(parseAppData(JSON.parse(JSON.stringify(seed)))).toEqual(seed);
  });

  it('từ chối dữ liệu không phải của app', () => {
    expect(parseAppData(null)).toBeNull();
    expect(parseAppData([1, 2])).toBeNull();
    expect(parseAppData({ hello: 'world' })).toBeNull();
    expect(parseAppData({ version: 2, programs: [] })).toBeNull();
  });

  it('làm sạch từng mục', () => {
    const data = parseAppData({
      programs: [
        { id: 'x', school: '  A  ', status: 'nope', deadline: '2027-02-30', tuition: -5, link: 'javascript:alert(1)' },
        { id: 'x', name: 'B', priority: 'high', currency: 'EUR', tuition: 100, link: 'https://example.org/b' },
        { notes: 'thiếu tên' },
      ],
      tasks: [{ title: 'Việc', due: '2027-01-01', stage: 'apply', done: true }, { title: '' }],
      scholarships: [{ name: 'HB', eligible: 'maybe' }],
      rates: { EUR: 'abc', GBP: 1.3, USD: 9 },
      weights: { cost: 99, work: 2 },
    })!;
    expect(data.programs).toHaveLength(2);
    const [a, b] = data.programs;
    expect(a.school).toBe('A');
    expect(a.status).toBe('researching');
    expect(a.deadline).toBeNull();
    expect(a.tuition).toBeNull();
    expect(a.link).toBe('');
    expect(b.id).not.toBe('x');
    expect(b.priority).toBe('high');
    expect(b.link).toBe('https://example.org/b');
    expect(data.tasks).toHaveLength(1);
    expect(data.tasks[0]).toMatchObject({ title: 'Việc', due: '2027-01-01', stage: 'apply', done: true });
    expect(data.scholarships[0].eligible).toBe('unknown');
    expect(data.rates).toEqual({ USD: 1, EUR: 1.15, GBP: 1.3, CAD: 0.73 });
    expect(data.weights).toEqual({ cost: 3, work: 2, duration: 1, priority: 2 });
  });

  it('chỉ nhận liên kết https', () => {
    expect(safeLink('https://warwick.ac.uk/x')).toBe('https://warwick.ac.uk/x');
    expect(safeLink('http://warwick.ac.uk/x')).toBe('');
    expect(safeLink('data:text/html,hi')).toBe('');
    expect(safeLink('https://bad url')).toBe('');
  });

  it('so sánh nội dung không phụ thuộc thứ tự khóa và thời điểm sửa', () => {
    const a = seedData();
    const b = { ...seedData(), updatedAt: '2027-01-01T00:00:00.000Z' };
    b.programs[0] = Object.fromEntries(Object.entries(b.programs[0]).reverse()) as typeof b.programs[0];
    expect(sameContent(a, b)).toBe(true);
    b.tasks[0] = { ...b.tasks[0], done: true };
    expect(sameContent(a, b)).toBe(false);
    expect(stableStringify({ b: 1, a: [true, null] })).toBe('{"a":[true,null],"b":1}');
  });
});

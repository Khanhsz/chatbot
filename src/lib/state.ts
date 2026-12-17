import type { AppData, Program, ProgramStatus, Rates, Scholarship, ScholarshipStatus, Task, Weights } from '../types';

export type Action =
  | { type: 'program/save'; program: Program }
  | { type: 'program/delete'; id: string }
  | { type: 'program/status'; id: string; status: ProgramStatus }
  | { type: 'task/save'; task: Task }
  | { type: 'task/delete'; id: string }
  | { type: 'task/toggle'; id: string }
  | { type: 'scholarship/save'; scholarship: Scholarship }
  | { type: 'scholarship/delete'; id: string }
  | { type: 'scholarship/status'; id: string; status: ScholarshipStatus }
  | { type: 'rates/set'; rates: Rates }
  | { type: 'weights/set'; weights: Weights }
  | { type: 'intake/set'; intake: string }
  | { type: 'data/replace'; data: AppData }
  | { type: 'undo' }
  /** Dữ liệu đến từ thiết bị khác: thay thế, không ghi vào lịch sử hoàn tác. */
  | { type: 'remote/adopt'; data: AppData };

export type Stamped = Action & { at: string };

export interface History {
  past: AppData[];
  present: AppData;
}

export const HISTORY_LIMIT = 30;

/** Cài đặt (tỷ giá, trọng số, kỳ nhập học) không vào lịch sử hoàn tác, để kéo thanh trượt không làm đầy lịch sử. */
const SETTINGS: Action['type'][] = ['rates/set', 'weights/set', 'intake/set'];

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [...list, item];
  const next = list.slice();
  next[i] = item;
  return next;
}

function apply(data: AppData, a: Action): AppData {
  switch (a.type) {
    case 'program/save':
      return { ...data, programs: upsert(data.programs, a.program) };
    case 'program/delete':
      return { ...data, programs: data.programs.filter((p) => p.id !== a.id) };
    case 'program/status':
      return { ...data, programs: data.programs.map((p) => (p.id === a.id ? { ...p, status: a.status } : p)) };
    case 'task/save':
      return { ...data, tasks: upsert(data.tasks, a.task) };
    case 'task/delete':
      return { ...data, tasks: data.tasks.filter((t) => t.id !== a.id) };
    case 'task/toggle':
      return { ...data, tasks: data.tasks.map((t) => (t.id === a.id ? { ...t, done: !t.done } : t)) };
    case 'scholarship/save':
      return { ...data, scholarships: upsert(data.scholarships, a.scholarship) };
    case 'scholarship/delete':
      return { ...data, scholarships: data.scholarships.filter((s) => s.id !== a.id) };
    case 'scholarship/status':
      return { ...data, scholarships: data.scholarships.map((s) => (s.id === a.id ? { ...s, status: a.status } : s)) };
    case 'rates/set':
      return { ...data, rates: { ...a.rates, USD: 1 } };
    case 'weights/set':
      return { ...data, weights: a.weights };
    case 'intake/set':
      return { ...data, intake: a.intake };
    case 'data/replace':
      return a.data;
    default:
      return data;
  }
}

export function reducer(h: History, a: Stamped): History {
  if (a.type === 'remote/adopt') return { past: [], present: a.data };
  if (a.type === 'undo') {
    const prev = h.past[h.past.length - 1];
    if (!prev) return h;
    return { past: h.past.slice(0, -1), present: { ...prev, updatedAt: a.at } };
  }
  const next = apply(h.present, a);
  if (next === h.present) return h;
  const present = { ...next, updatedAt: a.at };
  if (SETTINGS.includes(a.type)) return { past: h.past, present };
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present };
}

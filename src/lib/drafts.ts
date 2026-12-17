/*
 * Bản nháp của các form: số được giữ dưới dạng chữ để người dùng gõ dở vẫn không mất.
 * Khi lưu, bản nháp đi qua cùng bộ kiểm tra như dữ liệu đọc từ bộ nhớ.
 */
import type { AppData, Currency, Priority, Program, ProgramStatus, Scholarship, Task, TaskStage, TuitionBasis } from '../types';
import { isISODate } from './dates';
import { newId } from './id';
import { parseAmount } from './money';
import { isObj, parseAppData, parseProgram, parseScholarship, parseTask, safeLink } from './validate';

export interface ProgramDraft {
  id: string;
  school: string;
  name: string;
  country: string;
  status: ProgramStatus;
  priority: Priority | '';
  deadline: string;
  deadlineNote: string;
  durationMonths: string;
  tuition: string;
  currency: Currency;
  tuitionBasis: TuitionBasis;
  livingPerMonth: string;
  ielts: string;
  test: string;
  workRights: string;
  workMonths: string;
  notes: string;
  link: string;
  needsCheck: boolean;
}

export interface TaskDraft {
  id: string;
  title: string;
  due: string;
  stage: TaskStage;
  done: boolean;
  notes: string;
}

export type ScholarshipDraft = Scholarship;

export type Errors<T> = Partial<Record<keyof T, string>>;

export interface Result<V, D> {
  value: V | null;
  errors: Errors<D>;
}

const numText = (n: number | null) => (n == null ? '' : String(n));

export function emptyProgramDraft(): ProgramDraft {
  return {
    id: newId('p'),
    school: '',
    name: '',
    country: '',
    status: 'researching',
    priority: '',
    deadline: '',
    deadlineNote: '',
    durationMonths: '',
    tuition: '',
    currency: 'EUR',
    tuitionBasis: 'year',
    livingPerMonth: '',
    ielts: '',
    test: '',
    workRights: '',
    workMonths: '',
    notes: '',
    link: '',
    needsCheck: false,
  };
}

export function programToDraft(p: Program): ProgramDraft {
  return {
    ...p,
    priority: p.priority ?? '',
    deadline: p.deadline ?? '',
    durationMonths: numText(p.durationMonths),
    tuition: numText(p.tuition),
    livingPerMonth: numText(p.livingPerMonth),
    workMonths: numText(p.workMonths),
  };
}

function months(text: string, min: number): number | null | 'bad' {
  const t = text.trim();
  if (t === '') return null;
  if (!/^\d{1,3}$/.test(t)) return 'bad';
  const n = Number(t);
  return n < min || n > 120 ? 'bad' : n;
}

export function draftToProgram(d: ProgramDraft): Result<Program, ProgramDraft> {
  const errors: Errors<ProgramDraft> = {};
  if (!d.school.trim() && !d.name.trim()) errors.school = 'Cần tên trường hoặc tên chương trình.';
  if (d.deadline && !isISODate(d.deadline)) errors.deadline = 'Ngày không hợp lệ.';
  const duration = months(d.durationMonths, 1);
  if (duration === 'bad') errors.durationMonths = 'Nhập số tháng, từ 1 đến 120.';
  const work = months(d.workMonths, 0);
  if (work === 'bad') errors.workMonths = 'Nhập số tháng, từ 0 đến 120.';
  const tuition = parseAmount(d.tuition);
  if (Number.isNaN(tuition)) errors.tuition = 'Nhập số nguyên, ví dụ 19.300.';
  const living = parseAmount(d.livingPerMonth);
  if (Number.isNaN(living)) errors.livingPerMonth = 'Nhập số nguyên, ví dụ 1.200.';
  if (d.link.trim() && !safeLink(d.link)) errors.link = 'Liên kết phải bắt đầu bằng https://';
  if (Object.keys(errors).length > 0) return { value: null, errors };
  const value = parseProgram(
    {
      ...d,
      priority: d.priority || null,
      deadline: d.deadline || null,
      durationMonths: duration,
      tuition,
      livingPerMonth: living,
      workMonths: work,
    },
    new Set(),
  );
  return value ? { value, errors } : { value: null, errors: { school: 'Không lưu được chương trình này.' } };
}

export function emptyTaskDraft(): TaskDraft {
  return { id: newId('t'), title: '', due: '', stage: 'prep', done: false, notes: '' };
}

export function taskToDraft(t: Task): TaskDraft {
  return { ...t, due: t.due ?? '' };
}

export function draftToTask(d: TaskDraft): Result<Task, TaskDraft> {
  const errors: Errors<TaskDraft> = {};
  if (!d.title.trim()) errors.title = 'Cần tên việc.';
  if (d.due && !isISODate(d.due)) errors.due = 'Ngày không hợp lệ.';
  if (Object.keys(errors).length > 0) return { value: null, errors };
  const value = parseTask({ ...d, due: d.due || null }, new Set());
  return value ? { value, errors } : { value: null, errors: { title: 'Không lưu được việc này.' } };
}

export function emptyScholarshipDraft(): ScholarshipDraft {
  return {
    id: newId('s'),
    name: '',
    country: '',
    value: '',
    deadline: '',
    status: 'researching',
    eligible: 'unknown',
    notes: '',
    link: '',
  };
}

export function draftToScholarship(d: ScholarshipDraft): Result<Scholarship, ScholarshipDraft> {
  const errors: Errors<ScholarshipDraft> = {};
  if (!d.name.trim()) errors.name = 'Cần tên học bổng.';
  if (d.link.trim() && !safeLink(d.link)) errors.link = 'Liên kết phải bắt đầu bằng https://';
  if (Object.keys(errors).length > 0) return { value: null, errors };
  const value = parseScholarship(d, new Set());
  return value ? { value, errors } : { value: null, errors: { name: 'Không lưu được học bổng này.' } };
}

/* Trạng thái giao diện được giữ qua lần tải lại khi có phiên bản mới (claude.hot). */

export type ModalState =
  | { kind: 'program'; draft: ProgramDraft; isNew: boolean }
  | { kind: 'task'; draft: TaskDraft; isNew: boolean }
  | { kind: 'scholarship'; draft: ScholarshipDraft; isNew: boolean }
  | { kind: 'reset' }
  | { kind: 'import'; data: AppData };

export interface Filters {
  q: string;
  country: string;
  status: string;
  sort: 'deadline' | 'cost' | 'score' | 'name';
  hideDone: boolean;
  stage: string;
  hideIneligible: boolean;
  metric: 'score' | 'cost' | 'duration' | 'work';
}

export const DEFAULT_FILTERS: Filters = {
  q: '',
  country: '',
  status: 'active',
  sort: 'deadline',
  hideDone: false,
  stage: '',
  hideIneligible: false,
  metric: 'score',
};

/** Lấy từng khóa của mẫu từ giá trị đã lưu, nếu cùng kiểu. */
function coerce<T extends object>(template: T, v: unknown): T {
  if (!isObj(v)) return template;
  const out = { ...template };
  for (const k of Object.keys(template) as (keyof T)[]) {
    const val = v[k as string];
    if (typeof val === typeof template[k]) out[k] = val as T[keyof T];
  }
  return out;
}

export function restoreFilters(v: unknown): Filters {
  return coerce(DEFAULT_FILTERS, v);
}

export function restoreModal(v: unknown): ModalState | null {
  if (!isObj(v)) return null;
  const isNew = v.isNew === true;
  switch (v.kind) {
    case 'program':
      return { kind: 'program', draft: coerce(emptyProgramDraft(), v.draft), isNew };
    case 'task':
      return { kind: 'task', draft: coerce(emptyTaskDraft(), v.draft), isNew };
    case 'scholarship':
      return { kind: 'scholarship', draft: coerce(emptyScholarshipDraft(), v.draft), isNew };
    case 'reset':
      return { kind: 'reset' };
    case 'import': {
      const data = parseAppData(v.data);
      return data ? { kind: 'import', data } : null;
    }
    default:
      return null;
  }
}

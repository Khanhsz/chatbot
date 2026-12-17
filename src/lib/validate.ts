import type {
  AppData,
  Currency,
  Eligibility,
  Priority,
  Program,
  ProgramStatus,
  Rates,
  Scholarship,
  ScholarshipStatus,
  Task,
  TaskStage,
  TuitionBasis,
  Weights,
} from '../types';
import { isISODate } from './dates';
import { ID_PATTERN, newId } from './id';
import { CURRENCIES, ELIGIBILITY, PRIORITY, PROGRAM_STATUS, SCHOLARSHIP_STATUS, TASK_STAGE, keysOf } from './labels';
import { DEFAULT_WEIGHTS } from './score';

export const DEFAULT_RATES: Rates = { USD: 1, EUR: 1.15, GBP: 1.33, CAD: 0.73 };
export const DEFAULT_INTAKE = 'Mùa thu 2028';

export const LIMITS = { programs: 200, tasks: 500, scholarships: 200, short: 200, note: 4000 };

type Obj = Record<string, unknown>;

export function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function str(v: unknown, max = LIMITS.short): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function num(v: unknown, min: number, max: number): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function date(v: unknown): string | null {
  return isISODate(v) ? v : null;
}

/** Chỉ giữ liên kết https://, để không bao giờ dựng được liên kết javascript: hay data:. */
export function safeLink(v: unknown): string {
  const s = str(v, 2000);
  if (!/^https:\/\/[^\s]+$/i.test(s)) return '';
  try {
    return new URL(s).protocol === 'https:' ? s : '';
  } catch {
    return '';
  }
}

function idFrom(v: unknown, prefix: string, seen: Set<string>): string {
  let id = typeof v === 'string' && ID_PATTERN.test(v) ? v : newId(prefix);
  while (seen.has(id)) id = newId(prefix);
  seen.add(id);
  return id;
}

const PROGRAM_STATUSES = keysOf(PROGRAM_STATUS);
const PRIORITIES = keysOf(PRIORITY);
const STAGES = keysOf(TASK_STAGE);
const SCHOLARSHIP_STATUSES = keysOf(SCHOLARSHIP_STATUS);
const ELIGIBILITIES = keysOf(ELIGIBILITY);
const BASES: TuitionBasis[] = ['year', 'total'];

export function parseProgram(v: unknown, seen: Set<string>): Program | null {
  if (!isObj(v)) return null;
  const school = str(v.school);
  const name = str(v.name);
  if (!school && !name) return null;
  return {
    id: idFrom(v.id, 'p', seen),
    school,
    name,
    country: str(v.country, 60),
    status: oneOf<ProgramStatus>(v.status, PROGRAM_STATUSES, 'researching'),
    priority: typeof v.priority === 'string' && (PRIORITIES as string[]).includes(v.priority) ? (v.priority as Priority) : null,
    deadline: date(v.deadline),
    deadlineNote: str(v.deadlineNote, 300),
    durationMonths: num(v.durationMonths, 1, 120),
    tuition: num(v.tuition, 0, 10_000_000),
    currency: oneOf<Currency>(v.currency, CURRENCIES, 'USD'),
    tuitionBasis: oneOf<TuitionBasis>(v.tuitionBasis, BASES, 'total'),
    livingPerMonth: num(v.livingPerMonth, 0, 1_000_000),
    ielts: str(v.ielts, 60),
    test: str(v.test, 120),
    workRights: str(v.workRights, 120),
    workMonths: num(v.workMonths, 0, 120),
    notes: str(v.notes, LIMITS.note),
    link: safeLink(v.link),
    needsCheck: v.needsCheck === true,
  };
}

export function parseTask(v: unknown, seen: Set<string>): Task | null {
  if (!isObj(v)) return null;
  const title = str(v.title, 300);
  if (!title) return null;
  return {
    id: idFrom(v.id, 't', seen),
    title,
    due: date(v.due),
    stage: oneOf<TaskStage>(v.stage, STAGES, 'prep'),
    done: v.done === true,
    notes: str(v.notes, LIMITS.note),
  };
}

export function parseScholarship(v: unknown, seen: Set<string>): Scholarship | null {
  if (!isObj(v)) return null;
  const name = str(v.name);
  if (!name) return null;
  return {
    id: idFrom(v.id, 's', seen),
    name,
    country: str(v.country, 60),
    value: str(v.value),
    deadline: str(v.deadline, 300),
    status: oneOf<ScholarshipStatus>(v.status, SCHOLARSHIP_STATUSES, 'researching'),
    eligible: oneOf<Eligibility>(v.eligible, ELIGIBILITIES, 'unknown'),
    notes: str(v.notes, LIMITS.note),
    link: safeLink(v.link),
  };
}

function parseList<T>(v: unknown, max: number, parse: (item: unknown, seen: Set<string>) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of v.slice(0, max)) {
    const parsed = parse(item, seen);
    if (parsed) out.push(parsed);
  }
  return out;
}

function parseRates(v: unknown): Rates {
  const src = isObj(v) ? v : {};
  const rates = { ...DEFAULT_RATES };
  for (const c of CURRENCIES) {
    const n = num(src[c], 0.0001, 100_000);
    if (n != null) rates[c] = n;
  }
  rates.USD = 1;
  return rates;
}

function parseWeights(v: unknown): Weights {
  const src = isObj(v) ? v : {};
  const w = { ...DEFAULT_WEIGHTS };
  for (const k of Object.keys(w) as (keyof Weights)[]) {
    const n = num(src[k], 0, 10);
    if (n != null) w[k] = n;
  }
  return w;
}

/**
 * Đọc dữ liệu từ nguồn bất kỳ (bộ nhớ, file nhập, bộ nhớ trên Claude) thành AppData hợp lệ.
 * Trả về null khi không phải dữ liệu của ứng dụng này.
 */
export function parseAppData(raw: unknown): AppData | null {
  if (!isObj(raw)) return null;
  if (raw.version !== undefined && raw.version !== 1) return null;
  if (!Array.isArray(raw.programs) && !Array.isArray(raw.tasks) && !Array.isArray(raw.scholarships)) return null;
  const stamp = typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt)) ? raw.updatedAt : null;
  return {
    version: 1,
    intake: str(raw.intake, 80) || DEFAULT_INTAKE,
    programs: parseList(raw.programs, LIMITS.programs, parseProgram),
    tasks: parseList(raw.tasks, LIMITS.tasks, parseTask),
    scholarships: parseList(raw.scholarships, LIMITS.scholarships, parseScholarship),
    rates: parseRates(raw.rates),
    weights: parseWeights(raw.weights),
    updatedAt: stamp,
  };
}

/** JSON với khóa đã sắp xếp, để so sánh không phụ thuộc thứ tự khóa. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (isObj(v)) {
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

/** So sánh nội dung, bỏ qua thời điểm sửa. */
export function sameContent(a: AppData, b: AppData): boolean {
  return stableStringify({ ...a, updatedAt: null }) === stableStringify({ ...b, updatedAt: null });
}

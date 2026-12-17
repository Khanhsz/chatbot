import type { Program, Rates, Weights } from '../types';
import { ACTIVE_STATUSES } from './labels';
import { programCostUSD } from './money';

export type CriterionKey = keyof Weights;

export const CRITERIA: { key: CriterionKey; label: string; hint: string }[] = [
  { key: 'cost', label: 'Chi phí', hint: 'Tổng chi phí thấp hơn được điểm cao hơn' },
  { key: 'work', label: 'Ở lại làm việc', hint: 'Được ở lại tìm việc lâu hơn được điểm cao hơn' },
  { key: 'duration', label: 'Thời gian học', hint: 'Khóa ngắn hơn được điểm cao hơn' },
  { key: 'priority', label: 'Ưu tiên của bạn', hint: 'Cao = 100, Trung bình hoặc chưa đặt = 50, Thấp = 0' },
];

export const DEFAULT_WEIGHTS: Weights = { cost: 3, work: 3, duration: 1, priority: 2 };

const PRIORITY_VALUE = { high: 1, medium: 0.5, low: 0 } as const;

export interface ScoreRow {
  program: Program;
  /** 0–100, hoặc null khi mọi trọng số bằng 0. */
  score: number | null;
  /** Điểm từng tiêu chí, 0–1; null khi thiếu dữ liệu. */
  parts: Record<CriterionKey, number | null>;
  /** Giá trị gốc: USD, tháng, tháng, 0–1. */
  values: Record<CriterionKey, number | null>;
  missing: CriterionKey[];
}

export interface ScoreResult {
  rows: ScoreRow[];
  /** true khi mọi chương trình đều có sinh hoạt phí, nên chi phí gồm cả sinh hoạt phí. */
  includeLiving: boolean;
  totalWeight: number;
}

export function isActive(p: Program): boolean {
  return ACTIVE_STATUSES.includes(p.status);
}

function normalise(values: (number | null)[], better: 'low' | 'high'): (number | null)[] {
  const known = values.filter((v): v is number => v != null && Number.isFinite(v));
  if (known.length === 0) return values.map(() => null);
  const min = Math.min(...known);
  const max = Math.max(...known);
  return values.map((v) => {
    if (v == null || !Number.isFinite(v)) return null;
    if (max === min) return 1;
    return better === 'low' ? (max - v) / (max - min) : (v - min) / (max - min);
  });
}

/** Xếp hạng các chương trình còn xét theo tổng điểm có trọng số, chuẩn hóa min–max. */
export function scorePrograms(programs: Program[], rates: Rates, weights: Weights): ScoreResult {
  const active = programs.filter(isActive);
  const includeLiving = active.length > 0 && active.every((p) => p.livingPerMonth != null && p.durationMonths != null);

  const raw = {
    cost: active.map((p) => programCostUSD(p, rates, includeLiving)),
    work: active.map((p) => p.workMonths),
    duration: active.map((p) => p.durationMonths),
    priority: active.map((p) => (p.priority ? PRIORITY_VALUE[p.priority] : 0.5)),
  };
  const norm = {
    cost: normalise(raw.cost, 'low'),
    work: normalise(raw.work, 'high'),
    duration: normalise(raw.duration, 'low'),
    priority: raw.priority,
  };

  const totalWeight = CRITERIA.reduce((sum, c) => sum + Math.max(0, weights[c.key]), 0);

  const rows: ScoreRow[] = active.map((program, i) => {
    const parts = {
      cost: norm.cost[i],
      work: norm.work[i],
      duration: norm.duration[i],
      priority: norm.priority[i],
    };
    const values = {
      cost: raw.cost[i],
      work: raw.work[i],
      duration: raw.duration[i],
      priority: raw.priority[i],
    };
    const missing = CRITERIA.map((c) => c.key).filter((k) => parts[k] == null);
    let score: number | null = null;
    if (totalWeight > 0) {
      const sum = CRITERIA.reduce((acc, c) => acc + Math.max(0, weights[c.key]) * (parts[c.key] ?? 0), 0);
      score = (sum / totalWeight) * 100;
    }
    return { program, score, parts, values, missing };
  });

  rows.sort((a, b) => {
    const s = (b.score ?? -1) - (a.score ?? -1);
    if (Math.abs(s) > 1e-9) return s;
    const da = a.program.deadline ?? '9999-12-31';
    const db = b.program.deadline ?? '9999-12-31';
    if (da !== db) return da < db ? -1 : 1;
    return a.program.school.localeCompare(b.program.school, 'vi');
  });

  return { rows, includeLiving, totalWeight };
}

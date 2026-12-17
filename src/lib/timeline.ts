import type { AppData, Program, Task } from '../types';
import { daysBetween, monthKey } from './dates';
import { OPEN_STATUSES } from './labels';

const DEGREE_WORDS = /^(msc|ms|ma|m\.sc\.?|mphil|master(?:'s)?(?:\s+of|\s+in)?)\s+/i;
const SMALL_WORDS = new Set(['and', 'of', 'in', 'the', 'for', '&', 'và']);

/** Viết tắt tên chương trình: "MSc Data Science and Business Analytics" → "DSBA". */
export function abbreviate(name: string): string {
  const rest = name.replace(DEGREE_WORDS, '').replace(/\(.*?\)/g, ' ');
  const words = rest.split(/[\s/,-]+/).filter((w) => w && !SMALL_WORDS.has(w.toLowerCase()));
  const letters = words.map((w) => w[0]).filter((c) => /\p{Lu}/u.test(c));
  return letters.length >= 2 ? letters.join('') : rest.trim().slice(0, 18);
}

/** Tên ngắn cho chip: tên trường, thêm viết tắt chương trình nếu trường có hơn một chương trình. */
export function shortLabel(p: Program, all: Program[]): string {
  const school = p.school || p.name;
  const shared = all.some((o) => o.id !== p.id && o.school === p.school);
  return shared && p.name ? `${school} ${abbreviate(p.name)}` : school;
}

export interface DeadlineItem {
  program: Program;
  label: string;
  days: number;
}

export interface TaskItem {
  task: Task;
  days: number;
}

export interface MonthRow {
  key: string;
  deadlines: DeadlineItem[];
  tasks: TaskItem[];
}

/** Hạn nộp của chương trình chưa nộp, sắp theo ngày. */
export function openDeadlines(data: AppData, today: string): DeadlineItem[] {
  return data.programs
    .filter((p) => p.deadline && OPEN_STATUSES.includes(p.status))
    .map((p) => ({ program: p, label: shortLabel(p, data.programs), days: daysBetween(today, p.deadline!) }))
    .sort((a, b) => (a.program.deadline! < b.program.deadline! ? -1 : a.program.deadline! > b.program.deadline! ? 1 : 0));
}

/** Việc chưa xong có ngày, sắp theo ngày. */
export function openTasks(data: AppData, today: string): TaskItem[] {
  return data.tasks
    .filter((t) => !t.done && t.due)
    .map((t) => ({ task: t, days: daysBetween(today, t.due!) }))
    .sort((a, b) => (a.task.due! < b.task.due! ? -1 : a.task.due! > b.task.due! ? 1 : 0));
}

/**
 * Lịch theo tháng: chỉ các tháng có hạn nộp hoặc việc cần làm.
 * Hạn nộp đã qua bị bỏ; việc quá hạn vẫn giữ ở tháng của nó để không bị quên.
 */
export function monthRows(data: AppData, today: string): MonthRow[] {
  const map = new Map<string, MonthRow>();
  const row = (key: string) => {
    let r = map.get(key);
    if (!r) {
      r = { key, deadlines: [], tasks: [] };
      map.set(key, r);
    }
    return r;
  };
  for (const d of openDeadlines(data, today)) {
    if (d.days >= 0) row(monthKey(d.program.deadline!)).deadlines.push(d);
  }
  for (const t of openTasks(data, today)) row(monthKey(t.task.due!)).tasks.push(t);
  return [...map.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** Việc tiếp theo: việc quá hạn sớm nhất, nếu không thì việc chưa xong gần nhất. */
export function nextTask(data: AppData, today: string): TaskItem | null {
  return openTasks(data, today)[0] ?? null;
}

export function nextDeadline(data: AppData, today: string): DeadlineItem | null {
  return openDeadlines(data, today).find((d) => d.days >= 0) ?? null;
}

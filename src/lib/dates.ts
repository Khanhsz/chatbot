const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface YMD {
  y: number;
  m: number;
  d: number;
}

/** Ngày hôm nay theo giờ máy (không dùng toISOString, vì nó tính theo UTC). */
export function todayISO(now: Date = new Date()): string {
  return toISO({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });
}

export function toISO({ y, m, d }: YMD): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function parseISODate(value: unknown): YMD | null {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1) return null;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d > daysInMonth) return null;
  return { y, m, d };
}

export function isISODate(value: unknown): value is string {
  return parseISODate(value) !== null;
}

/** Số ngày từ `from` đến `to` (âm nếu `to` đã qua). */
export function daysBetween(from: string, to: string): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  if (!a || !b) return Number.NaN;
  const ms = Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d);
  return Math.round(ms / 86_400_000);
}

/** dd/mm/yyyy */
export function formatDate(iso: string | null | undefined): string {
  const p = parseISODate(iso);
  if (!p) return '';
  return `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}/${p.y}`;
}

export function relativeDays(days: number): string {
  if (Number.isNaN(days)) return '';
  if (days === 0) return 'hôm nay';
  if (days === 1) return 'ngày mai';
  if (days === -1) return 'quá hạn 1 ngày';
  if (days < 0) return `quá hạn ${-days} ngày`;
  return `còn ${days} ngày`;
}

/** yyyy-mm, dùng để nhóm theo tháng. */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function formatMonthKey(key: string): string {
  const [y, m] = key.split('-');
  return `Tháng ${Number(m)}/${y}`;
}

/** Thời điểm dạng "17/12/2026 14:05" theo giờ máy, cho ISO timestamp. */
export function formatStamp(stamp: string | null | undefined): string {
  if (!stamp) return '';
  const t = new Date(stamp);
  if (Number.isNaN(t.getTime())) return '';
  const hh = String(t.getHours()).padStart(2, '0');
  const mm = String(t.getMinutes()).padStart(2, '0');
  return `${formatDate(todayISO(t))} ${hh}:${mm}`;
}

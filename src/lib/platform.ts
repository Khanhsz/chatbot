/*
 * Kết nối với môi trường Claude khi app chạy dưới dạng artifact.
 * Ngoài Claude (chạy local, Vercel...) window.claude không tồn tại và app chỉ lưu trên trình duyệt.
 * Chỉ đọc `use` và `hot` trên window.claude.
 */
import type { DocRef } from './sync';

export interface DbLike {
  doc(path: string): DocRef;
}

export interface UserLike {
  id(): Promise<string | null>;
}

export interface DownloadsLike {
  save(req: { filename: string; data: string | Blob }): Promise<{ status: string }>;
}

export interface Hot {
  data?: unknown;
  ready?: (start: (data: unknown) => void) => void;
  snapshot?: (get: () => unknown) => void;
}

interface ClaudeGlobal {
  use?: (name: string) => Promise<unknown>;
  hot?: Hot;
}

function claude(): ClaudeGlobal | undefined {
  try {
    return (globalThis as { claude?: ClaudeGlobal }).claude;
  } catch {
    return undefined;
  }
}

export function inClaude(): boolean {
  return typeof claude()?.use === 'function';
}

export function getHot(): Hot | undefined {
  return claude()?.hot;
}

export async function getCapability<T>(name: 'db' | 'user' | 'downloads'): Promise<T | null> {
  const use = claude()?.use;
  if (typeof use !== 'function') return null;
  try {
    return ((await use(name)) as T | null) ?? null;
  } catch {
    return null;
  }
}

/** Mã lỗi từ db hoặc downloads; lỗi không rõ coi như 'unavailable'. */
export function errorCode(e: unknown): string {
  if (typeof e === 'object' && e !== null && typeof (e as { code?: unknown }).code === 'string') {
    return (e as { code: string }).code;
  }
  return 'unavailable';
}

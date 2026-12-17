import type { AppData } from '../types';
import { isObj, parseAppData } from './validate';

/** Giữ nguyên khóa này để dữ liệu đã lưu vẫn mở được ở các bản sau. */
export const STORAGE_KEY = 'ho-so-thac-si:v1';

export interface Stored {
  data: AppData;
  /** Có thay đổi chưa ghi được lên bộ nhớ trên Claude. */
  unsynced: boolean;
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadStored(): Stored | null {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isObj(parsed)) return null;
    const data = parseAppData(parsed.data);
    return data ? { data, unsynced: parsed.unsynced === true } : null;
  } catch {
    return null;
  }
}

export function saveStored(value: Stored): boolean {
  try {
    const s = storage();
    if (!s) return false;
    s.setItem(STORAGE_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

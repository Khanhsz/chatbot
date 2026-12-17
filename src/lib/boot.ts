import { seedData } from '../data/seed';
import type { AppData } from '../types';
import { restoreFilters, restoreModal, type Filters, type ModalState } from './drafts';
import { loadStored } from './storage';
import { isObj, parseAppData } from './validate';

export interface Boot {
  data: AppData;
  unsynced: boolean;
  modal: ModalState | null;
  filters: Filters;
}

/**
 * Dữ liệu khởi động: bản giữ lại khi trang tải lại vì có phiên bản mới (hot),
 * rồi bản lưu trên trình duyệt, cuối cùng là dữ liệu mẫu (chưa được lưu ở đâu cả).
 */
export function loadBoot(hot: unknown): Boot {
  const stored = loadStored();
  const h = isObj(hot) ? hot : {};
  const fromHot = h.data !== undefined ? parseAppData(h.data) : null;
  return {
    data: fromHot ?? stored?.data ?? seedData(),
    unsynced: stored?.unsynced ?? false,
    modal: restoreModal(h.modal),
    filters: restoreFilters(h.filters),
  };
}

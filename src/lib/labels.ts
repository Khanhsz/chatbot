import type {
  Currency,
  Eligibility,
  Priority,
  ProgramStatus,
  ScholarshipStatus,
  TaskStage,
  TuitionBasis,
} from '../types';

export const PROGRAM_STATUS: Record<ProgramStatus, string> = {
  researching: 'Đang tìm hiểu',
  preparing: 'Chuẩn bị hồ sơ',
  submitted: 'Đã nộp',
  interview: 'Phỏng vấn',
  admitted: 'Trúng tuyển',
  rejected: 'Từ chối',
  skipped: 'Bỏ qua',
};

/** Chương trình còn trong danh sách xét (không bị từ chối hay bỏ qua). */
export const ACTIVE_STATUSES: ProgramStatus[] = ['researching', 'preparing', 'submitted', 'interview', 'admitted'];
/** Chương trình chưa nộp, nên hạn nộp vẫn còn ý nghĩa. */
export const OPEN_STATUSES: ProgramStatus[] = ['researching', 'preparing'];

export const PRIORITY: Record<Priority, string> = {
  high: 'Cao',
  medium: 'Trung bình',
  low: 'Thấp',
};

export const TASK_STAGE: Record<TaskStage, string> = {
  prep: 'Chuẩn bị',
  scholarship: 'Học bổng',
  documents: 'Hồ sơ',
  apply: 'Nộp hồ sơ',
  milestone: 'Mốc',
  after: 'Sau khi có kết quả',
};

export const SCHOLARSHIP_STATUS: Record<ScholarshipStatus, string> = {
  researching: 'Đang tìm hiểu',
  preparing: 'Chuẩn bị',
  submitted: 'Đã nộp',
  won: 'Nhận được',
  lost: 'Không đạt',
  skipped: 'Bỏ qua',
};

export const ELIGIBILITY: Record<Eligibility, string> = {
  yes: 'Đủ điều kiện',
  no: 'Chưa đủ điều kiện',
  unknown: 'Chưa rõ',
};

export const CURRENCIES: Currency[] = ['USD', 'EUR', 'GBP', 'CAD'];

export const TUITION_BASIS: Record<TuitionBasis, string> = {
  year: 'mỗi năm',
  total: 'cả chương trình',
};

/** Gợi ý số tháng được ở lại tìm việc sau tốt nghiệp, theo quốc gia (ước tính, cần kiểm tra). */
export const COUNTRY_WORK_MONTHS: Record<string, number> = {
  'Ý': 12,
  'Hà Lan': 12,
  'Đức': 18,
  'Anh': 18,
  'Mỹ': 36,
  'Canada': 36,
};

export const COUNTRIES = Object.keys(COUNTRY_WORK_MONTHS);

export function keysOf<T extends string>(rec: Record<T, string>): T[] {
  return Object.keys(rec) as T[];
}

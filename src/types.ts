export type ProgramStatus =
  | 'researching'
  | 'preparing'
  | 'submitted'
  | 'interview'
  | 'admitted'
  | 'rejected'
  | 'skipped';

export type Priority = 'high' | 'medium' | 'low';
export type Currency = 'USD' | 'EUR' | 'GBP' | 'CAD';
/** 'year': học phí mỗi năm; 'total': học phí cả chương trình. */
export type TuitionBasis = 'year' | 'total';
export type TaskStage = 'prep' | 'scholarship' | 'documents' | 'apply' | 'milestone' | 'after';
export type ScholarshipStatus = 'researching' | 'preparing' | 'submitted' | 'won' | 'lost' | 'skipped';
export type Eligibility = 'yes' | 'no' | 'unknown';

export interface Program {
  id: string;
  school: string;
  name: string;
  country: string;
  status: ProgramStatus;
  priority: Priority | null;
  /** yyyy-mm-dd, giờ địa phương. */
  deadline: string | null;
  deadlineNote: string;
  durationMonths: number | null;
  tuition: number | null;
  currency: Currency;
  tuitionBasis: TuitionBasis;
  /** Cùng đơn vị tiền tệ với học phí. */
  livingPerMonth: number | null;
  ielts: string;
  test: string;
  workRights: string;
  workMonths: number | null;
  notes: string;
  link: string;
  needsCheck: boolean;
}

export interface Task {
  id: string;
  title: string;
  due: string | null;
  stage: TaskStage;
  done: boolean;
  notes: string;
}

export interface Scholarship {
  id: string;
  name: string;
  country: string;
  value: string;
  /** Hạn nộp dạng chữ, vì nhiều học bổng chỉ có khoảng thời gian dự kiến. */
  deadline: string;
  status: ScholarshipStatus;
  eligible: Eligibility;
  notes: string;
  link: string;
}

/** Giá trị của 1 đơn vị tiền tệ, tính bằng USD. */
export type Rates = Record<Currency, number>;

export interface Weights {
  cost: number;
  work: number;
  duration: number;
  priority: number;
}

export interface AppData {
  version: 1;
  intake: string;
  programs: Program[];
  tasks: Task[];
  scholarships: Scholarship[];
  rates: Rates;
  weights: Weights;
  /** ISO timestamp của lần sửa cuối; null nghĩa là dữ liệu mẫu chưa sửa. */
  updatedAt: string | null;
}

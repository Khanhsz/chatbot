import { useMemo } from 'react';
import type { Filters } from '../lib/drafts';
import { OPEN_STATUSES, PRIORITY, PROGRAM_STATUS, TUITION_BASIS, keysOf } from '../lib/labels';
import { formatMoney, livingTotal, programCostUSD, toUSD } from '../lib/money';
import { isActive, scorePrograms } from '../lib/score';
import { LIMITS } from '../lib/validate';
import type { AppData, Program, ProgramStatus } from '../types';
import { Due, Empty, ExternalLink } from './ui';

interface Props {
  data: AppData;
  today: string;
  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  onAdd: () => void;
  onEdit: (p: Program) => void;
  onDelete: (p: Program) => void;
  onStatus: (id: string, status: ProgramStatus) => void;
}

const STATUSES = keysOf(PROGRAM_STATUS);

function matches(p: Program, f: Filters): boolean {
  if (f.country && p.country !== f.country) return false;
  if (f.status === 'active' && !isActive(p)) return false;
  if (f.status && f.status !== 'active' && f.status !== 'all' && p.status !== f.status) return false;
  const q = f.q.trim().toLocaleLowerCase('vi');
  if (!q) return true;
  return [p.school, p.name, p.country, p.notes, p.deadlineNote, p.test].some((s) => s.toLocaleLowerCase('vi').includes(q));
}

export function Programs({ data, today, filters, setFilters, onAdd, onEdit, onDelete, onStatus }: Props) {
  const scores = useMemo(() => {
    const m = new Map<string, number | null>();
    for (const r of scorePrograms(data.programs, data.rates, data.weights).rows) m.set(r.program.id, r.score);
    return m;
  }, [data.programs, data.rates, data.weights]);

  const countries = useMemo(
    () => [...new Set(data.programs.map((p) => p.country).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')),
    [data.programs],
  );

  const list = data.programs.filter((p) => matches(p, filters));
  const cost = (p: Program) => programCostUSD(p, data.rates, false) ?? Number.POSITIVE_INFINITY;
  list.sort((a, b) => {
    switch (filters.sort) {
      case 'cost':
        return cost(a) - cost(b);
      case 'score':
        return (scores.get(b.id) ?? -1) - (scores.get(a.id) ?? -1);
      case 'name':
        return `${a.school} ${a.name}`.localeCompare(`${b.school} ${b.name}`, 'vi');
      default:
        return (a.deadline ?? '9999') < (b.deadline ?? '9999') ? -1 : (a.deadline ?? '9999') > (b.deadline ?? '9999') ? 1 : 0;
    }
  });

  const full = data.programs.length >= LIMITS.programs;

  return (
    <section className="wrap section" aria-labelledby="programs-title">
      <div className="section-head">
        <h1 id="programs-title">Chương trình</h1>
        <button type="button" className="btn primary" onClick={onAdd} disabled={full}>
          Thêm chương trình
        </button>
      </div>
      <div className="toolbar" role="search">
        <input
          type="search"
          className="grow"
          placeholder="Tìm trường, chương trình, ghi chú"
          aria-label="Tìm chương trình"
          value={filters.q}
          onChange={(e) => setFilters({ q: e.target.value })}
        />
        <select aria-label="Quốc gia" value={filters.country} onChange={(e) => setFilters({ country: e.target.value })}>
          <option value="">Mọi quốc gia</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select aria-label="Trạng thái" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })}>
          <option value="active">Đang xét</option>
          <option value="all">Mọi trạng thái</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {PROGRAM_STATUS[s]}
            </option>
          ))}
        </select>
        <select aria-label="Sắp xếp" value={filters.sort} onChange={(e) => setFilters({ sort: e.target.value as Filters['sort'] })}>
          <option value="deadline">Theo hạn nộp</option>
          <option value="cost">Theo chi phí</option>
          <option value="score">Theo điểm</option>
          <option value="name">Theo tên</option>
        </select>
      </div>
      <p className="count">
        {list.length} trong {data.programs.length} chương trình
        {full ? ` · đã đạt giới hạn ${LIMITS.programs}` : ''}
      </p>

      {list.length === 0 ? (
        <Empty>Không có chương trình nào khớp bộ lọc.</Empty>
      ) : (
        <ul className="rows">
          {list.map((p) => (
            <ProgramRow
              key={p.id}
              p={p}
              data={data}
              today={today}
              score={scores.get(p.id) ?? null}
              onEdit={onEdit}
              onDelete={onDelete}
              onStatus={onStatus}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ProgramRow(props: {
  p: Program;
  data: AppData;
  today: string;
  score: number | null;
  onEdit: (p: Program) => void;
  onDelete: (p: Program) => void;
  onStatus: (id: string, status: ProgramStatus) => void;
}) {
  const { p, data, today, score } = props;
  const tuitionUSD = programCostUSD(p, data.rates, false);
  const living = livingTotal(p);
  const selectId = `status-${p.id}`;
  return (
    <li className="row" id={`prog-${p.id}`}>
      <div className="row-head">
        <div className="row-title">
          <h2>{p.school || p.name}</h2>
          {p.school && <p className="row-sub">{p.name}</p>}
          <p className="meta">
            {[p.country, p.durationMonths && `${p.durationMonths} tháng`, p.test].filter(Boolean).join(' · ')}
            {p.needsCheck && <span className="tag verify">Cần kiểm tra</span>}
          </p>
        </div>
        <div className="row-status">
          <label htmlFor={selectId} className="sr-only">
            Trạng thái của {p.school || p.name}
          </label>
          <select id={selectId} value={p.status} onChange={(e) => props.onStatus(p.id, e.target.value as ProgramStatus)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROGRAM_STATUS[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <dl className="facts">
        <div>
          <dt>Hạn nộp</dt>
          <dd>
            <Due iso={p.deadline} today={today} quiet={!OPEN_STATUSES.includes(p.status)} />
          </dd>
          {p.deadlineNote && <dd className="note">{p.deadlineNote}</dd>}
        </div>
        <div>
          <dt>Học phí cả khóa</dt>
          <dd className="num">{tuitionUSD != null ? formatMoney(tuitionUSD) : '—'}</dd>
          <dd className="note">
            {p.tuition != null ? `${formatMoney(p.tuition, p.currency)} ${TUITION_BASIS[p.tuitionBasis]}` : 'Chưa có học phí'}
            {living != null && tuitionUSD != null && `; cả sinh hoạt phí ${formatMoney(tuitionUSD + toUSD(living, p.currency, data.rates))}`}
          </dd>
        </div>
        <div>
          <dt>Ở lại làm việc</dt>
          <dd className="num">{p.workMonths != null ? `${p.workMonths} tháng` : '—'}</dd>
          {p.workRights && <dd className="note">{p.workRights}</dd>}
        </div>
        <div>
          <dt>IELTS · ưu tiên · điểm</dt>
          <dd>
            {p.ielts || 'Chưa có IELTS'} · {p.priority ? PRIORITY[p.priority] : 'Chưa đặt'} · {score == null ? '—' : Math.round(score)}
          </dd>
        </div>
      </dl>
      {p.notes && <p className="row-notes">{p.notes}</p>}
      <div className="row-actions">
        <ExternalLink href={p.link}>Trang chương trình</ExternalLink>
        <button type="button" className="btn" onClick={() => props.onEdit(p)}>
          Sửa
        </button>
        <button type="button" className="btn danger" onClick={() => props.onDelete(p)}>
          Xoá
        </button>
      </div>
    </li>
  );
}

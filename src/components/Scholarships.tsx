import type { Filters } from '../lib/drafts';
import { ELIGIBILITY, SCHOLARSHIP_STATUS, keysOf } from '../lib/labels';
import { LIMITS } from '../lib/validate';
import type { AppData, Scholarship, ScholarshipStatus } from '../types';
import { Empty, ExternalLink } from './ui';

interface Props {
  data: AppData;
  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  onAdd: () => void;
  onEdit: (s: Scholarship) => void;
  onDelete: (s: Scholarship) => void;
  onStatus: (id: string, status: ScholarshipStatus) => void;
}

const ORDER = { yes: 0, unknown: 1, no: 2 } as const;

export function Scholarships({ data, filters, setFilters, onAdd, onEdit, onDelete, onStatus }: Props) {
  const list = data.scholarships
    .filter((s) => !filters.hideIneligible || s.eligible !== 'no')
    .sort((a, b) => ORDER[a.eligible] - ORDER[b.eligible]);
  const ok = data.scholarships.filter((s) => s.eligible === 'yes').length;
  const no = data.scholarships.filter((s) => s.eligible === 'no').length;

  return (
    <section className="wrap section" aria-labelledby="sch-title">
      <div className="section-head">
        <h1 id="sch-title">Học bổng</h1>
        <button type="button" className="btn primary" onClick={onAdd} disabled={data.scholarships.length >= LIMITS.scholarships}>
          Thêm học bổng
        </button>
      </div>
      <p className="big-line">
        <strong>{ok}</strong> đủ điều kiện, <strong>{data.scholarships.length - ok - no}</strong> chưa rõ, <strong>{no}</strong> chưa đủ điều kiện cho{' '}
        {data.intake.toLocaleLowerCase('vi')}
      </p>
      <div className="toolbar">
        <label className="check">
          <input type="checkbox" checked={filters.hideIneligible} onChange={(e) => setFilters({ hideIneligible: e.target.checked })} />
          <span>Ẩn học bổng chưa đủ điều kiện</span>
        </label>
      </div>
      {list.length === 0 ? (
        <Empty>{data.scholarships.length === 0 ? 'Chưa có học bổng nào.' : 'Không có học bổng nào khớp bộ lọc.'}</Empty>
      ) : (
        <ul className="rows">
          {list.map((s) => {
            const selectId = `sch-status-${s.id}`;
            return (
              <li key={s.id} className={s.eligible === 'no' ? 'row muted-row' : 'row'}>
                <div className="row-head">
                  <div className="row-title">
                    <h2>{s.name}</h2>
                    <p className="meta">
                      {[s.country, s.value].filter(Boolean).join(' · ')}
                      <span className={`tag elig-${s.eligible}`}>{ELIGIBILITY[s.eligible]}</span>
                    </p>
                  </div>
                  <div className="row-status">
                    <label htmlFor={selectId} className="sr-only">
                      Trạng thái của {s.name}
                    </label>
                    <select id={selectId} value={s.status} onChange={(e) => onStatus(s.id, e.target.value as ScholarshipStatus)}>
                      {keysOf(SCHOLARSHIP_STATUS).map((k) => (
                        <option key={k} value={k}>
                          {SCHOLARSHIP_STATUS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <dl className="facts one">
                  <div>
                    <dt>Hạn nộp</dt>
                    <dd>{s.deadline || 'Chưa rõ'}</dd>
                  </div>
                </dl>
                {s.notes && <p className="row-notes">{s.notes}</p>}
                <div className="row-actions">
                  <ExternalLink href={s.link}>Trang học bổng</ExternalLink>
                  <button type="button" className="btn" onClick={() => onEdit(s)}>
                    Sửa
                  </button>
                  <button type="button" className="btn danger" onClick={() => onDelete(s)}>
                    Xoá
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

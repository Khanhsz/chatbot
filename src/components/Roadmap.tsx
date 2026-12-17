import type { Filters } from '../lib/drafts';
import { formatMonthKey, monthKey } from '../lib/dates';
import { TASK_STAGE, keysOf } from '../lib/labels';
import { LIMITS } from '../lib/validate';
import type { AppData, Task } from '../types';
import { Due, Empty, Progress } from './ui';

interface Props {
  data: AppData;
  today: string;
  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  onToggle: (id: string) => void;
  onAdd: () => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
}

export function Roadmap({ data, today, filters, setFilters, onToggle, onAdd, onEdit, onDelete }: Props) {
  const done = data.tasks.filter((t) => t.done).length;
  const total = data.tasks.length;
  const shown = data.tasks.filter((t) => (!filters.hideDone || !t.done) && (!filters.stage || t.stage === filters.stage));

  const groups = new Map<string, Task[]>();
  for (const t of shown) {
    const key = t.due ? monthKey(t.due) : 'none';
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === 'none' ? 1 : b === 'none' ? -1 : a < b ? -1 : 1));
  for (const k of keys) groups.get(k)!.sort((a, b) => (a.due ?? '') .localeCompare(b.due ?? '') || a.title.localeCompare(b.title, 'vi'));

  return (
    <section className="wrap section" aria-labelledby="roadmap-title">
      <div className="section-head">
        <h1 id="roadmap-title">Lộ trình</h1>
        <button type="button" className="btn primary" onClick={onAdd} disabled={total >= LIMITS.tasks}>
          Thêm việc
        </button>
      </div>
      <div className="progress-head">
        <p className="big-line">
          <strong>
            {done}/{total}
          </strong>{' '}
          việc đã xong
        </p>
        <Progress value={total ? done / total : 0} label="Tiến độ lộ trình" />
      </div>
      <div className="toolbar">
        <label className="check">
          <input type="checkbox" checked={filters.hideDone} onChange={(e) => setFilters({ hideDone: e.target.checked })} />
          <span>Ẩn việc đã xong</span>
        </label>
        <select aria-label="Giai đoạn" value={filters.stage} onChange={(e) => setFilters({ stage: e.target.value })}>
          <option value="">Mọi giai đoạn</option>
          {keysOf(TASK_STAGE).map((s) => (
            <option key={s} value={s}>
              {TASK_STAGE[s]}
            </option>
          ))}
        </select>
      </div>

      {keys.length === 0 ? (
        <Empty>{total === 0 ? 'Chưa có việc nào. Thêm việc đầu tiên để bắt đầu lộ trình.' : 'Không có việc nào khớp bộ lọc.'}</Empty>
      ) : (
        keys.map((k) => (
          <section className="task-group" key={k} aria-label={k === 'none' ? 'Chưa đặt ngày' : formatMonthKey(k)}>
            <h2>{k === 'none' ? 'Chưa đặt ngày' : formatMonthKey(k)}</h2>
            <ul className="tasks">
              {groups.get(k)!.map((t) => (
                <li key={t.id} className={t.done ? 'task done' : 'task'}>
                  <label className="check task-check">
                    <input type="checkbox" checked={t.done} onChange={() => onToggle(t.id)} />
                    <span className="task-title">{t.title}</span>
                  </label>
                  <p className="task-meta">
                    <Due iso={t.due} today={today} quiet={t.done} /> <span className="tag">{TASK_STAGE[t.stage]}</span>
                  </p>
                  {t.notes && <p className="task-notes">{t.notes}</p>}
                  <div className="row-actions">
                    <button type="button" className="btn" onClick={() => onEdit(t)}>
                      Sửa
                    </button>
                    <button type="button" className="btn danger" onClick={() => onDelete(t)}>
                      Xoá
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </section>
  );
}

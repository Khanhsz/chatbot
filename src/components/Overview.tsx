import { formatDate, parseISODate, relativeDays } from '../lib/dates';
import { TASK_STAGE } from '../lib/labels';
import { formatMoney } from '../lib/money';
import { isActive, scorePrograms } from '../lib/score';
import { monthRows, nextDeadline, nextTask, type MonthRow } from '../lib/timeline';
import type { AppData, Program } from '../types';
import { Progress } from './ui';

interface Props {
  data: AppData;
  today: string;
  onToggleTask: (id: string) => void;
  onShowProgram: (p: Program) => void;
}

export function Overview({ data, today, onToggleTask, onShowProgram }: Props) {
  const next = nextTask(data, today);
  const deadline = nextDeadline(data, today);
  const rows = monthRows(data, today);
  const done = data.tasks.filter((t) => t.done).length;
  const active = data.programs.filter(isActive);
  const submitted = data.programs.filter((p) => ['submitted', 'interview', 'admitted'].includes(p.status)).length;
  const open = data.scholarships.filter((s) => s.eligible !== 'no' && !['lost', 'skipped'].includes(s.status)).length;
  const top = scorePrograms(data.programs, data.rates, data.weights).rows.slice(0, 3);

  return (
    <>
      <section className="band hero" aria-labelledby="next-title">
        <div className="wrap hero-grid">
          <div className="hero-main">
            <p className="lead">{next ? (next.days < 0 ? 'Việc đã quá hạn' : 'Việc tiếp theo') : 'Lộ trình'}</p>
            <h1 id="next-title">{next ? next.task.title : 'Không còn việc nào có hạn'}</h1>
            {next && (
              <p className="hero-sub">
                <time dateTime={next.task.due!}>{formatDate(next.task.due)}</time> · {TASK_STAGE[next.task.stage]}
                {next.task.notes ? ` · ${next.task.notes}` : ''}
              </p>
            )}
            {next && (
              <button type="button" className="btn on-band" onClick={() => onToggleTask(next.task.id)}>
                Đánh dấu đã xong
              </button>
            )}
          </div>
          {next && (
            <p className={next.days < 0 ? 'countdown late' : 'countdown'}>
              <strong>{Math.abs(next.days)}</strong>
              <span>{next.days < 0 ? 'ngày quá hạn' : next.days === 0 ? 'hạn là hôm nay' : 'ngày nữa'}</span>
            </p>
          )}
        </div>
        <div className="wrap">
          <dl className="figures">
            <div>
              <dt>Hạn nộp gần nhất</dt>
              <dd className="big">{deadline ? formatDate(deadline.program.deadline) : '—'}</dd>
              <dd>{deadline ? `${deadline.label}, ${relativeDays(deadline.days)}` : 'Chưa có hạn nộp sắp tới'}</dd>
            </div>
            <div>
              <dt>Chương trình đang xét</dt>
              <dd className="big">{active.length}</dd>
              <dd>{submitted} đã nộp</dd>
            </div>
            <div>
              <dt>Việc đã xong</dt>
              <dd className="big">
                {done}/{data.tasks.length}
              </dd>
              <dd>
                <Progress value={data.tasks.length ? done / data.tasks.length : 0} label="Tiến độ lộ trình" />
              </dd>
            </div>
            <div>
              <dt>Học bổng còn cơ hội</dt>
              <dd className="big">{open}</dd>
              <dd>{data.scholarships.length - open} chưa hợp hoặc đã xong</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="wrap section" aria-labelledby="months-title">
        <div className="section-head">
          <h2 id="months-title">Lịch theo tháng</h2>
          <a href="#lo-trinh">Mở lộ trình</a>
        </div>
        {rows.length === 0 ? (
          <p className="empty">Chưa có hạn nộp hay việc nào có ngày.</p>
        ) : (
          <ol className="months">
            {rows.map((r) => (
              <MonthRowView key={r.key} row={r} onShowProgram={onShowProgram} />
            ))}
          </ol>
        )}
      </section>

      <section className="wrap section" aria-labelledby="top-title">
        <div className="section-head">
          <h2 id="top-title">Đứng đầu theo trọng số hiện tại</h2>
          <a href="#so-sanh">Chỉnh trọng số</a>
        </div>
        {top.length === 0 ? (
          <p className="empty">Chưa có chương trình nào đang xét.</p>
        ) : (
          <ol className="podium">
            {top.map((r, i) => (
              <li key={r.program.id} className={i === 0 ? 'first' : undefined}>
                <span className="rank">{i + 1}</span>
                <div className="podium-name">
                  <strong>{r.program.school}</strong>
                  <span>{r.program.name}</span>
                </div>
                <div className="bar-track" aria-hidden="true">
                  <span style={{ width: `${r.score ?? 0}%` }} />
                </div>
                <span className="podium-score">{r.score == null ? '—' : `${Math.round(r.score)} điểm`}</span>
                <span className="podium-meta">
                  {[r.values.cost != null && formatMoney(r.values.cost), r.program.durationMonths && `${r.program.durationMonths} tháng`, r.program.workMonths != null && `ở lại ${r.program.workMonths} tháng`]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function MonthRowView({ row, onShowProgram }: { row: MonthRow; onShowProgram: (p: Program) => void }) {
  const [y, m] = row.key.split('-');
  const late = row.tasks.some((t) => t.days < 0);
  return (
    <li className={late ? 'month late' : 'month'}>
      <div className="m-label">
        <strong>Tháng {Number(m)}</strong>
        <span>{y}</span>
      </div>
      <div className="m-body">
        {row.deadlines.length > 0 && (
          <div className="m-line">
            <span className="m-kind">Hạn nộp</span>
            <ul className="chips">
              {row.deadlines.map((d) => (
                <li key={d.program.id}>
                  <button
                    type="button"
                    className="chip deadline"
                    title={`${d.program.school} · ${d.program.name}${d.program.deadlineNote ? ` · ${d.program.deadlineNote}` : ''}`}
                    onClick={() => onShowProgram(d.program)}
                  >
                    {d.label}
                    <span className="chip-day">{dayMonth(d.program.deadline!)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {row.tasks.length > 0 && (
          <div className="m-line">
            <span className="m-kind">Việc</span>
            <ul className="chips">
              {row.tasks.map((t) => (
                <li key={t.task.id}>
                  <span className={t.days < 0 ? 'chip todo late' : 'chip todo'}>
                    {t.task.title}
                    <span className="chip-day">{t.days < 0 ? relativeDays(t.days) : dayMonth(t.task.due!)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </li>
  );
}

function dayMonth(iso: string): string {
  const p = parseISODate(iso);
  return p ? `${p.d}/${p.m}` : '';
}


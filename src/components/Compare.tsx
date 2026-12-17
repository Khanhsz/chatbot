import type { Filters } from '../lib/drafts';
import { formatMoney } from '../lib/money';
import { CRITERIA, DEFAULT_WEIGHTS, scorePrograms, type ScoreRow } from '../lib/score';
import type { AppData, Weights } from '../types';
import { Empty } from './ui';

interface Props {
  data: AppData;
  metric: Filters['metric'];
  setMetric: (m: Filters['metric']) => void;
  onWeights: (w: Weights) => void;
}

const METRICS: { key: Filters['metric']; label: string }[] = [
  { key: 'score', label: 'Điểm tổng hợp' },
  { key: 'cost', label: 'Chi phí' },
  { key: 'duration', label: 'Thời gian học' },
  { key: 'work', label: 'Ở lại làm việc' },
];

interface Bar {
  row: ScoreRow;
  value: number | null;
  text: string;
}

function bars(rows: ScoreRow[], metric: Filters['metric']): { list: Bar[]; max: number } {
  const pick = (r: ScoreRow): number | null => {
    if (metric === 'score') return r.score;
    if (metric === 'cost') return r.values.cost;
    if (metric === 'duration') return r.values.duration;
    return r.values.work;
  };
  const fmt = (v: number) =>
    metric === 'score' ? `${Math.round(v)} điểm` : metric === 'cost' ? formatMoney(v) : `${Math.round(v)} tháng`;
  const list = rows.map((row) => {
    const value = pick(row);
    return { row, value, text: value == null ? 'Thiếu dữ liệu' : fmt(value) };
  });
  // Chi phí và thời gian: thấp lên đầu. Điểm và quyền ở lại: cao lên đầu. Thiếu dữ liệu xuống cuối.
  const asc = metric === 'cost' || metric === 'duration';
  list.sort((a, b) => {
    if (a.value == null || b.value == null) return a.value == null ? (b.value == null ? 0 : 1) : -1;
    return asc ? a.value - b.value : b.value - a.value;
  });
  const max = metric === 'score' ? 100 : Math.max(0, ...list.map((b) => b.value ?? 0));
  return { list, max };
}

export function Compare({ data, metric, setMetric, onWeights }: Props) {
  const result = scorePrograms(data.programs, data.rates, data.weights);
  const { list, max } = bars(result.rows, metric);
  const w = data.weights;

  return (
    <section className="wrap section compare" aria-labelledby="compare-title">
      <div className="section-head">
        <h1 id="compare-title">So sánh</h1>
      </div>
      <div className="compare-grid">
        <div className="weights" role="group" aria-labelledby="weights-title">
          <h2 id="weights-title">Trọng số</h2>
          <p className="hint">Kéo để đặt mức quan trọng của từng tiêu chí, từ 0 (bỏ qua) đến 5.</p>
          {CRITERIA.map((c) => (
            <div className="slider" key={c.key}>
              <label htmlFor={`w-${c.key}`}>
                <span>{c.label}</span>
                <output htmlFor={`w-${c.key}`}>{w[c.key]}</output>
              </label>
              <input
                id={`w-${c.key}`}
                type="range"
                min={0}
                max={5}
                step={1}
                value={Math.min(5, w[c.key])}
                aria-describedby={`w-${c.key}-hint`}
                onChange={(e) => onWeights({ ...w, [c.key]: Number(e.target.value) })}
              />
              <small id={`w-${c.key}-hint`} className="hint">
                {c.hint}
              </small>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => onWeights({ ...DEFAULT_WEIGHTS })}>
            Đặt lại mặc định
          </button>
        </div>

        <div className="ranking">
          <div className="seg" role="group" aria-label="Xếp theo">
            {METRICS.map((m) => (
              <button key={m.key} type="button" aria-pressed={metric === m.key} onClick={() => setMetric(m.key)}>
                {m.label}
              </button>
            ))}
          </div>
          {result.rows.length === 0 ? (
            <Empty>Chưa có chương trình nào đang xét. Chương trình bị từ chối hoặc bỏ qua không được xếp hạng.</Empty>
          ) : (
            <ol className="bars">
              {list.map((b, i) => (
                <li key={b.row.program.id} className={i === 0 && b.value != null ? 'lead-bar' : undefined}>
                  <span className="rank">{i + 1}</span>
                  <div className="bar-name">
                    <strong>{b.row.program.school || b.row.program.name}</strong>
                    <span>{b.row.program.school ? b.row.program.name : b.row.program.country}</span>
                  </div>
                  <div className="bar-cell">
                    <div className="bar-track" aria-hidden="true">
                      <span style={{ width: `${b.value == null || max === 0 ? 0 : Math.max(2, (b.value / max) * 100)}%` }} />
                    </div>
                    <span className="bar-value">{b.text}</span>
                  </div>
                  {metric === 'score' && (
                    <p className="bar-parts">
                      {CRITERIA.map((c) => {
                        const part = b.row.parts[c.key];
                        return `${c.label} ${part == null ? 'thiếu' : Math.round(part * 100)}`;
                      }).join(' · ')}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
          <p className="hint">
            {result.includeLiving
              ? 'Chi phí gồm học phí và sinh hoạt phí cả khóa, quy ra USD theo tỷ giá ở trang Dữ liệu.'
              : 'Chi phí chỉ tính học phí cả khóa, quy ra USD theo tỷ giá ở trang Dữ liệu. Điền sinh hoạt phí cho mọi chương trình để tính cả khoản này.'}{' '}
            Mỗi tiêu chí được quy về thang 0–100 trong nhóm đang so sánh; thiếu dữ liệu được 0.
            {result.totalWeight === 0 && ' Mọi trọng số đang bằng 0 nên chưa có điểm.'}
          </p>
        </div>
      </div>
    </section>
  );
}

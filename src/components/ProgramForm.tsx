import { useState, type FormEvent } from 'react';
import { draftToProgram, type Errors, type ProgramDraft } from '../lib/drafts';
import { COUNTRIES, COUNTRY_WORK_MONTHS, CURRENCIES, PRIORITY, PROGRAM_STATUS, TUITION_BASIS, keysOf } from '../lib/labels';
import type { Program } from '../types';
import { Field, described } from './ui';

interface Props {
  draft: ProgramDraft;
  isNew: boolean;
  onChange: (d: ProgramDraft) => void;
  onSave: (p: Program) => void;
  onCancel: () => void;
}

export function ProgramForm({ draft, isNew, onChange, onSave, onCancel }: Props) {
  const [errors, setErrors] = useState<Errors<ProgramDraft>>({});
  const set = <K extends keyof ProgramDraft>(key: K, value: ProgramDraft[K]) => onChange({ ...draft, [key]: value });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { value, errors: errs } = draftToProgram(draft);
    setErrors(errs);
    if (value) onSave(value);
    else document.getElementById(`pf-${Object.keys(errs)[0]}`)?.focus();
  };

  const text = (key: keyof ProgramDraft, label: string, opts: { hint?: string; max?: number; wide?: boolean; placeholder?: string } = {}) => (
    <Field id={`pf-${key}`} label={label} error={errors[key]} hint={opts.hint} wide={opts.wide}>
      <input
        {...described(`pf-${key}`, errors[key], opts.hint)}
        type="text"
        maxLength={opts.max ?? 200}
        placeholder={opts.placeholder}
        value={draft[key] as string}
        onChange={(e) => set(key, e.target.value as never)}
      />
    </Field>
  );

  const suggested = COUNTRY_WORK_MONTHS[draft.country.trim()];

  return (
    <form className="form" onSubmit={submit} noValidate>
      <fieldset>
        <legend>Chương trình</legend>
        {text('school', 'Trường', { placeholder: 'Ví dụ: Bocconi' })}
        {text('name', 'Tên chương trình', { placeholder: 'Ví dụ: MSc Economics' })}
        <Field id="pf-country" label="Quốc gia">
          <input
            id="pf-country"
            type="text"
            list="pf-countries"
            maxLength={60}
            value={draft.country}
            onChange={(e) => {
              const country = e.target.value;
              const months = COUNTRY_WORK_MONTHS[country.trim()];
              onChange({ ...draft, country, workMonths: draft.workMonths === '' && months ? String(months) : draft.workMonths });
            }}
          />
          <datalist id="pf-countries">
            {COUNTRIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        {text('link', 'Liên kết trang chương trình', { max: 2000, placeholder: 'https://' })}
      </fieldset>

      <fieldset>
        <legend>Hạn nộp và trạng thái</legend>
        <Field id="pf-status" label="Trạng thái">
          <select id="pf-status" value={draft.status} onChange={(e) => set('status', e.target.value as ProgramDraft['status'])}>
            {keysOf(PROGRAM_STATUS).map((s) => (
              <option key={s} value={s}>
                {PROGRAM_STATUS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="pf-priority" label="Ưu tiên">
          <select id="pf-priority" value={draft.priority} onChange={(e) => set('priority', e.target.value as ProgramDraft['priority'])}>
            <option value="">Chưa đặt</option>
            {keysOf(PRIORITY).map((p) => (
              <option key={p} value={p}>
                {PRIORITY[p]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="pf-deadline" label="Hạn nộp" error={errors.deadline}>
          <input {...described('pf-deadline', errors.deadline)} type="date" value={draft.deadline} onChange={(e) => set('deadline', e.target.value)} />
        </Field>
        {text('deadlineNote', 'Ghi chú về hạn', { max: 300, placeholder: 'Ví dụ: vòng 2, dự kiến' })}
      </fieldset>

      <fieldset>
        <legend>Chi phí và thời gian</legend>
        <Field id="pf-tuition" label="Học phí" error={errors.tuition}>
          <input
            {...described('pf-tuition', errors.tuition)}
            type="text"
            inputMode="numeric"
            placeholder="19.300"
            value={draft.tuition}
            onChange={(e) => set('tuition', e.target.value)}
          />
        </Field>
        <Field id="pf-currency" label="Tiền tệ">
          <select id="pf-currency" value={draft.currency} onChange={(e) => set('currency', e.target.value as ProgramDraft['currency'])}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field id="pf-basis" label="Học phí tính">
          <select id="pf-basis" value={draft.tuitionBasis} onChange={(e) => set('tuitionBasis', e.target.value as ProgramDraft['tuitionBasis'])}>
            {keysOf(TUITION_BASIS).map((b) => (
              <option key={b} value={b}>
                {TUITION_BASIS[b]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="pf-durationMonths" label="Thời gian học (tháng)" error={errors.durationMonths}>
          <input
            {...described('pf-durationMonths', errors.durationMonths)}
            type="text"
            inputMode="numeric"
            placeholder="12"
            value={draft.durationMonths}
            onChange={(e) => set('durationMonths', e.target.value)}
          />
        </Field>
        <Field
          id="pf-livingPerMonth"
          label="Sinh hoạt phí mỗi tháng"
          error={errors.livingPerMonth}
          hint="Cùng tiền tệ với học phí. Khi mọi chương trình đều có, trang So sánh tính cả khoản này."
          wide
        >
          <input
            {...described('pf-livingPerMonth', errors.livingPerMonth, 'x')}
            type="text"
            inputMode="numeric"
            placeholder="1.200"
            value={draft.livingPerMonth}
            onChange={(e) => set('livingPerMonth', e.target.value)}
          />
        </Field>
      </fieldset>

      <fieldset>
        <legend>Yêu cầu và quyền ở lại</legend>
        {text('ielts', 'IELTS tối thiểu', { max: 60, placeholder: '6.5' })}
        {text('test', 'GMAT/GRE', { max: 120 })}
        {text('workRights', 'Quyền ở lại làm việc', { max: 120, placeholder: 'Ví dụ: PGWP tới 3 năm' })}
        <Field
          id="pf-workMonths"
          label="Số tháng được ở lại"
          error={errors.workMonths}
          hint={suggested ? `Gợi ý cho ${draft.country.trim()}: ${suggested} tháng` : undefined}
        >
          <input
            {...described('pf-workMonths', errors.workMonths, suggested ? 'x' : undefined)}
            type="text"
            inputMode="numeric"
            value={draft.workMonths}
            onChange={(e) => set('workMonths', e.target.value)}
          />
        </Field>
      </fieldset>

      <fieldset>
        <legend>Ghi chú</legend>
        <Field id="pf-notes" label="Ghi chú" wide>
          <textarea id="pf-notes" rows={4} maxLength={4000} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <label className="check wide">
          <input type="checkbox" checked={draft.needsCheck} onChange={(e) => set('needsCheck', e.target.checked)} />
          <span>Còn thông tin cần kiểm tra trên trang trường</span>
        </label>
      </fieldset>

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Huỷ
        </button>
        <button type="submit" className="btn primary">
          {isNew ? 'Thêm chương trình' : 'Lưu thay đổi'}
        </button>
      </div>
    </form>
  );
}

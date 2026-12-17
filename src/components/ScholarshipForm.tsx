import { useState, type FormEvent } from 'react';
import { draftToScholarship, type Errors, type ScholarshipDraft } from '../lib/drafts';
import { ELIGIBILITY, SCHOLARSHIP_STATUS, keysOf } from '../lib/labels';
import type { Scholarship } from '../types';
import { Field, described } from './ui';

interface Props {
  draft: ScholarshipDraft;
  isNew: boolean;
  onChange: (d: ScholarshipDraft) => void;
  onSave: (s: Scholarship) => void;
  onCancel: () => void;
}

export function ScholarshipForm({ draft, isNew, onChange, onSave, onCancel }: Props) {
  const [errors, setErrors] = useState<Errors<ScholarshipDraft>>({});
  const set = <K extends keyof ScholarshipDraft>(key: K, value: ScholarshipDraft[K]) => onChange({ ...draft, [key]: value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { value, errors: errs } = draftToScholarship(draft);
    setErrors(errs);
    if (value) onSave(value);
    else document.getElementById(`sf-${Object.keys(errs)[0]}`)?.focus();
  };
  const text = (key: 'name' | 'country' | 'value' | 'deadline' | 'link', label: string, max: number, placeholder?: string) => (
    <Field id={`sf-${key}`} label={label} error={errors[key]} wide={key === 'name' || key === 'deadline'}>
      <input
        {...described(`sf-${key}`, errors[key])}
        type="text"
        maxLength={max}
        placeholder={placeholder}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </Field>
  );
  return (
    <form className="form" onSubmit={submit} noValidate>
      <fieldset>
        <legend>Học bổng</legend>
        {text('name', 'Tên học bổng', 200)}
        {text('country', 'Nước', 60)}
        {text('value', 'Giá trị', 200, 'Ví dụ: toàn phần')}
        {text('deadline', 'Hạn nộp', 300, 'Ví dụ: khoảng 10/2027')}
        <Field id="sf-eligible" label="Điều kiện cho kỳ dự định">
          <select id="sf-eligible" value={draft.eligible} onChange={(e) => set('eligible', e.target.value as ScholarshipDraft['eligible'])}>
            {keysOf(ELIGIBILITY).map((k) => (
              <option key={k} value={k}>
                {ELIGIBILITY[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="sf-status" label="Trạng thái">
          <select id="sf-status" value={draft.status} onChange={(e) => set('status', e.target.value as ScholarshipDraft['status'])}>
            {keysOf(SCHOLARSHIP_STATUS).map((k) => (
              <option key={k} value={k}>
                {SCHOLARSHIP_STATUS[k]}
              </option>
            ))}
          </select>
        </Field>
        {text('link', 'Liên kết', 2000, 'https://')}
        <Field id="sf-notes" label="Ghi chú" wide>
          <textarea id="sf-notes" rows={4} maxLength={4000} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </fieldset>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Huỷ
        </button>
        <button type="submit" className="btn primary">
          {isNew ? 'Thêm học bổng' : 'Lưu thay đổi'}
        </button>
      </div>
    </form>
  );
}

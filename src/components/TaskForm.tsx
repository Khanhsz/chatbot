import { useState, type FormEvent } from 'react';
import { draftToTask, type Errors, type TaskDraft } from '../lib/drafts';
import { TASK_STAGE, keysOf } from '../lib/labels';
import type { Task } from '../types';
import { Field, described } from './ui';

interface Props {
  draft: TaskDraft;
  isNew: boolean;
  onChange: (d: TaskDraft) => void;
  onSave: (t: Task) => void;
  onCancel: () => void;
}

export function TaskForm({ draft, isNew, onChange, onSave, onCancel }: Props) {
  const [errors, setErrors] = useState<Errors<TaskDraft>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { value, errors: errs } = draftToTask(draft);
    setErrors(errs);
    if (value) onSave(value);
    else document.getElementById(`tf-${Object.keys(errs)[0]}`)?.focus();
  };
  return (
    <form className="form" onSubmit={submit} noValidate>
      <fieldset>
        <legend>Việc cần làm</legend>
        <Field id="tf-title" label="Tên việc" error={errors.title} wide>
          <input
            {...described('tf-title', errors.title)}
            type="text"
            maxLength={300}
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
          />
        </Field>
        <Field id="tf-due" label="Hạn" error={errors.due}>
          <input {...described('tf-due', errors.due)} type="date" value={draft.due} onChange={(e) => onChange({ ...draft, due: e.target.value })} />
        </Field>
        <Field id="tf-stage" label="Giai đoạn">
          <select id="tf-stage" value={draft.stage} onChange={(e) => onChange({ ...draft, stage: e.target.value as TaskDraft['stage'] })}>
            {keysOf(TASK_STAGE).map((s) => (
              <option key={s} value={s}>
                {TASK_STAGE[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="tf-notes" label="Ghi chú" wide>
          <textarea id="tf-notes" rows={3} maxLength={4000} value={draft.notes} onChange={(e) => onChange({ ...draft, notes: e.target.value })} />
        </Field>
        <label className="check wide">
          <input type="checkbox" checked={draft.done} onChange={(e) => onChange({ ...draft, done: e.target.checked })} />
          <span>Đã xong</span>
        </label>
      </fieldset>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Huỷ
        </button>
        <button type="submit" className="btn primary">
          {isNew ? 'Thêm việc' : 'Lưu thay đổi'}
        </button>
      </div>
    </form>
  );
}

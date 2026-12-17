import type { ReactNode } from 'react';
import { daysBetween, formatDate, relativeDays } from '../lib/dates';

export function Field(props: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const { id, label, error, hint, wide, children } = props;
  return (
    <div className={wide ? 'field wide' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <small className="error" id={`${id}-msg`}>
          {error}
        </small>
      ) : hint ? (
        <small className="hint" id={`${id}-msg`}>
          {hint}
        </small>
      ) : null}
    </div>
  );
}

/** Thuộc tính aria cho ô nhập có thông báo bên dưới. */
export function described(id: string, error?: string, hint?: string) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error || hint ? `${id}-msg` : undefined,
  } as const;
}

export function Due({ iso, today, quiet }: { iso: string | null; today: string; quiet?: boolean }) {
  if (!iso) return <span className="due muted">Chưa đặt ngày</span>;
  const days = daysBetween(today, iso);
  const tone = quiet ? '' : days < 0 ? ' late' : days <= 30 ? ' soon' : '';
  return (
    <span className={`due${tone}`}>
      <time dateTime={iso}>{formatDate(iso)}</time>
      {!quiet && <span className="rel"> · {relativeDays(days)}</span>}
    </span>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100);
  return (
    <span className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  if (!href) return null;
  return (
    <a className="ext" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

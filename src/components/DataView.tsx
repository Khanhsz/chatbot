import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { formatStamp } from '../lib/dates';
import { CURRENCIES } from '../lib/labels';
import type { SyncStatus } from '../lib/sync';
import { parseAppData } from '../lib/validate';
import type { AppData, Currency, Rates } from '../types';
import { Field } from './ui';

interface Props {
  data: AppData;
  sync: SyncStatus;
  canDownload: boolean;
  onIntake: (intake: string) => void;
  onRates: (rates: Rates) => void;
  onDownload: (json: string) => Promise<'saved' | 'declined' | 'failed'>;
  onImport: (data: AppData) => void;
  onReset: () => void;
  onRetry: () => void;
}

/** Ô nhập giữ chữ đang gõ; chỉ báo lên khi giá trị hợp lệ. */
function SettingInput(props: {
  id: string;
  value: string;
  commit: (text: string) => boolean;
  inputMode?: 'decimal' | 'text';
  maxLength?: number;
}) {
  const { id, value, commit, inputMode, maxLength } = props;
  const [text, setText] = useState(value);
  const [bad, setBad] = useState(false);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);
  return (
    <input
      id={id}
      type="text"
      inputMode={inputMode}
      maxLength={maxLength}
      value={text}
      aria-invalid={bad || undefined}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        setBad(false);
        setText(value);
      }}
      onChange={(e) => {
        setText(e.target.value);
        setBad(!commit(e.target.value));
      }}
    />
  );
}

function storageText(sync: SyncStatus): string {
  switch (sync.kind) {
    case 'local':
      return 'Dữ liệu được lưu trên trình duyệt này. Xoá dữ liệu trình duyệt sẽ mất dữ liệu, nên thỉnh thoảng hãy tải file JSON về để sao lưu.';
    case 'local-only':
      return 'Không dùng được bộ nhớ trên Claude trong lần mở này, nên dữ liệu chỉ lưu trên trình duyệt này.';
    case 'connecting':
      return 'Đang kết nối với bộ nhớ riêng của bạn trên Claude.';
    case 'slow':
      return 'Chưa kết nối được bộ nhớ trên Claude. Bạn vẫn sửa được; thay đổi được giữ trên trình duyệt này và sẽ được lưu lên khi kết nối được.';
    case 'saving':
      return 'Đang lưu lên bộ nhớ riêng của bạn trên Claude.';
    case 'synced':
      return `Dữ liệu được lưu trong bộ nhớ riêng của bạn trên Claude, chỉ bạn xem được, và có mặt trên mọi thiết bị bạn mở app.${sync.savedAt ? ` Lần sửa cuối: ${formatStamp(sync.savedAt)}.` : ' Chưa có thay đổi nào được lưu; app đang hiện dữ liệu mẫu.'}`;
    case 'error':
      return sync.message;
    case 'conflict':
      return 'Có hai bản khác nhau: một trên Claude và một trên trình duyệt này. Chọn bản muốn giữ ở thông báo phía trên.';
  }
}

export function DataView(props: Props) {
  const { data, sync } = props;
  const [copyText, setCopyText] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [paste, setPaste] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const json = () => JSON.stringify(data, null, 2);

  const tryImport = (text: string) => {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      setMessage('Nội dung không phải JSON hợp lệ.');
      return;
    }
    const parsed = parseAppData(raw);
    if (!parsed) {
      setMessage('Đây không phải dữ liệu của app này.');
      return;
    }
    setMessage('');
    props.onImport(parsed);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage('File quá lớn (tối đa 2 MB).');
      return;
    }
    tryImport(await file.text());
  };

  const copy = async () => {
    const text = json();
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Đã sao chép JSON.');
      setCopyText(null);
    } catch {
      setCopyText(text);
      setMessage('Trình duyệt chặn sao chép tự động. Chọn nội dung trong ô bên dưới rồi sao chép.');
    }
  };

  const download = async () => {
    const result = await props.onDownload(json());
    if (result === 'saved') setMessage('Đã lưu file.');
    else if (result === 'failed') {
      setCopyText(json());
      setMessage('Không lưu được file ở đây. Hãy sao chép nội dung trong ô bên dưới.');
    }
  };

  const rate = (c: Currency) => (text: string) => {
    const n = Number(text.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0.0001 || n > 100_000) return false;
    props.onRates({ ...data.rates, [c]: n });
    return true;
  };

  return (
    <section className="wrap section data-view" aria-labelledby="data-title">
      <div className="section-head">
        <h1 id="data-title">Dữ liệu</h1>
      </div>

      <div className="data-grid">
        <section className="panel" aria-labelledby="settings-title">
          <h2 id="settings-title">Cài đặt</h2>
          <Field id="intake" label="Kỳ nhập học dự định">
            <SettingInput
              id="intake"
              value={data.intake}
              maxLength={80}
              commit={(t) => {
                const v = t.trim();
                if (!v) return false;
                props.onIntake(v);
                return true;
              }}
            />
          </Field>
          <h3>Tỷ giá quy đổi sang USD</h3>
          <p className="hint">Giá trị của 1 đơn vị tiền tệ tính bằng USD. Dùng để quy học phí về cùng một đơn vị khi so sánh.</p>
          <div className="rates">
            {CURRENCIES.filter((c) => c !== 'USD').map((c) => (
              <Field key={c} id={`rate-${c}`} label={`1 ${c} =`}>
                <SettingInput id={`rate-${c}`} value={String(data.rates[c])} inputMode="decimal" commit={rate(c)} />
              </Field>
            ))}
          </div>
        </section>

        <section className="panel" aria-labelledby="backup-title">
          <h2 id="backup-title">Sao lưu và khôi phục</h2>
          <div className="button-row">
            {props.canDownload && (
              <button type="button" className="btn primary" onClick={download}>
                Tải file JSON
              </button>
            )}
            <button type="button" className="btn" onClick={copy}>
              Sao chép JSON
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              Nhập từ file
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
          </div>
          {message && (
            <p className="hint" role="status">
              {message}
            </p>
          )}
          {copyText !== null && (
            <Field id="copy-box" label="Nội dung JSON">
              <textarea id="copy-box" rows={8} readOnly value={copyText} onFocus={(e) => e.currentTarget.select()} />
            </Field>
          )}
          <Field id="paste-box" label="Hoặc dán JSON đã sao lưu">
            <textarea id="paste-box" rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} />
          </Field>
          <div className="button-row">
            <button type="button" className="btn" disabled={!paste.trim()} onClick={() => tryImport(paste)}>
              Nhập nội dung đã dán
            </button>
            <button type="button" className="btn danger" onClick={props.onReset}>
              Khôi phục dữ liệu mẫu
            </button>
          </div>
        </section>

        <section className="panel" aria-labelledby="where-title">
          <h2 id="where-title">Lưu ở đâu</h2>
          <p>{storageText(sync)}</p>
          {sync.kind === 'error' && (
            <button type="button" className="btn" onClick={props.onRetry}>
              Thử lưu lại
            </button>
          )}
          <p className="hint">
            Dữ liệu mẫu được tra cứu tháng 12/2026. Hạn nộp là dự kiến cho kỳ nhập học mùa thu 2028, suy từ lịch của kỳ gần nhất; học phí ghi
            "ước tính" chưa được xác minh. Kiểm tra lại trên trang của trường trước khi nộp.
          </p>
        </section>
      </div>
    </section>
  );
}

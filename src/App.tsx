import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Compare } from './components/Compare';
import { DataView } from './components/DataView';
import { Confirm, Modal } from './components/Modal';
import { Overview } from './components/Overview';
import { ProgramForm } from './components/ProgramForm';
import { Programs } from './components/Programs';
import { Roadmap } from './components/Roadmap';
import { ScholarshipForm } from './components/ScholarshipForm';
import { Scholarships } from './components/Scholarships';
import { TaskForm } from './components/TaskForm';
import { Toast, type ToastMsg } from './components/Toast';
import { seedData } from './data/seed';
import type { Boot } from './lib/boot';
import { formatStamp, todayISO } from './lib/dates';
import {
  emptyProgramDraft,
  emptyScholarshipDraft,
  emptyTaskDraft,
  programToDraft,
  taskToDraft,
  type Filters,
  type ModalState,
} from './lib/drafts';
import { errorCode, getCapability, getHot, inClaude, type DbLike, type DownloadsLike, type UserLike } from './lib/platform';
import { reducer, type Action } from './lib/state';
import { saveStored } from './lib/storage';
import { SyncEngine, type SyncStatus } from './lib/sync';
import type { AppData } from './types';

const ROUTES = [
  { id: 'tong-quan', label: 'Tổng quan' },
  { id: 'chuong-trinh', label: 'Chương trình' },
  { id: 'so-sanh', label: 'So sánh' },
  { id: 'lo-trinh', label: 'Lộ trình' },
  { id: 'hoc-bong', label: 'Học bổng' },
  { id: 'du-lieu', label: 'Dữ liệu' },
] as const;

type Route = (typeof ROUTES)[number]['id'];

function readRoute(): Route {
  const h = location.hash.replace(/^#/, '');
  return (ROUTES.find((r) => r.id === h)?.id ?? 'tong-quan') as Route;
}

function useRoute(): Route {
  const [route, setRoute] = useState<Route>(readRoute);
  useEffect(() => {
    const on = () => setRoute(readRoute());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const t = setInterval(() => setToday(todayISO()), 60_000);
    return () => clearInterval(t);
  }, []);
  return today;
}

const SYNC_LABEL: Record<SyncStatus['kind'], string> = {
  local: 'Lưu trên trình duyệt này',
  'local-only': 'Chỉ lưu trên trình duyệt này',
  connecting: 'Đang kết nối…',
  slow: 'Chưa kết nối được',
  synced: 'Đã lưu',
  saving: 'Đang lưu…',
  error: 'Chưa lưu được',
  conflict: 'Có hai bản khác nhau',
};

export function App({ boot }: { boot: Boot }) {
  const [hist, dispatch] = useReducer(reducer, { past: [], present: boot.data });
  const data = hist.present;
  const route = useRoute();
  const today = useToday();
  const [modal, setModal] = useState<ModalState | null>(boot.modal);
  const [filters, setFiltersState] = useState<Filters>(boot.filters);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [sync, setSync] = useState<SyncStatus>(inClaude() ? { kind: 'connecting' } : { kind: 'local' });
  const [downloads, setDownloads] = useState<DownloadsLike | null>(null);

  const presentRef = useRef(data);
  presentRef.current = data;
  const unsyncedRef = useRef(boot.unsynced);
  /** Bản vừa nhận từ Claude; thay đổi này không phải do người dùng sửa. */
  const adoptedRef = useRef<AppData | null>(null);
  const engineRef = useRef<SyncEngine | null>(null);
  const hotRef = useRef({ data, modal, filters });
  hotRef.current = { data, modal, filters };

  /** Mọi thay đổi của người dùng đi qua đây để được đánh dấu thời gian và đồng bộ. */
  const act = useCallback((action: Action) => {
    dispatch({ ...action, at: new Date().toISOString() });
  }, []);

  const notify = useCallback((text: string, undo = false) => setToast({ id: Date.now() + Math.random(), text, undo }), []);

  const undo = useCallback(() => {
    act({ type: 'undo' });
    setToast(null);
  }, [act]);

  const setFilters = useCallback((f: Partial<Filters>) => setFiltersState((prev) => ({ ...prev, ...f })), []);

  // Giữ trạng thái khi trang tải lại vì có phiên bản mới.
  useEffect(() => {
    getHot()?.snapshot?.(() => hotRef.current);
  }, []);

  // Lưu vào trình duyệt sau mỗi thay đổi; báo cho bộ đồng bộ nếu do người dùng sửa.
  // Hành động không đổi gì thì không tạo state mới, nên effect này không chạy.
  useEffect(() => {
    const byUser = data !== boot.data && data !== adoptedRef.current;
    if (byUser) unsyncedRef.current = true;
    saveStored({ data, unsynced: unsyncedRef.current });
    if (byUser) engineRef.current?.notifyLocalChange();
  }, [data]);

  // Kết nối bộ nhớ riêng của người xem trên Claude, nếu app đang chạy trong Claude.
  useEffect(() => {
    if (!inClaude()) return;
    let cancelled = false;
    let engine: SyncEngine | null = null;
    const deadline = Date.now() + 10_000;
    const slow = setTimeout(() => {
      if (!cancelled && !engine) setSync({ kind: 'slow' });
    }, 10_000);
    void getCapability<DownloadsLike>('downloads').then((d) => {
      if (!cancelled) setDownloads(d);
    });
    void (async () => {
      const [db, user] = await Promise.all([getCapability<DbLike>('db'), getCapability<UserLike>('user')]);
      const id = user ? await user.id().catch(() => null) : null;
      if (cancelled) return;
      clearTimeout(slow);
      if (!db || !id) {
        setSync({ kind: 'local-only' });
        return;
      }
      let ref;
      try {
        ref = db.doc(`data/users/${id}/state`);
      } catch {
        setSync({ kind: 'local-only' });
        return;
      }
      engine = new SyncEngine({
        ref,
        deadline,
        getLocal: () => presentRef.current,
        isUnsynced: () => unsyncedRef.current,
        setUnsynced: (v) => {
          unsyncedRef.current = v;
          saveStored({ data: presentRef.current, unsynced: v });
        },
        adopt: (remote) => {
          adoptedRef.current = remote;
          dispatch({ type: 'remote/adopt', data: remote, at: new Date().toISOString() });
        },
        onStatus: setSync,
      });
      engineRef.current = engine;
      engine.start();
    })();
    return () => {
      cancelled = true;
      clearTimeout(slow);
      engine?.stop();
      engineRef.current = null;
    };
  }, []);

  // Ctrl/Cmd+Z để hoàn tác, trừ khi đang gõ trong ô nhập.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.documentElement.classList.contains('modal-open')) return;
      e.preventDefault();
      undo();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [undo]);

  useEffect(() => {
    const title = ROUTES.find((r) => r.id === route)?.label ?? '';
    document.title = route === 'tong-quan' ? 'Hồ sơ thạc sĩ' : `${title} · Hồ sơ thạc sĩ`;
  }, [route]);

  const download = async (json: string): Promise<'saved' | 'declined' | 'failed'> => {
    const filename = `ho-so-thac-si-${todayISO()}.json`;
    if (downloads) {
      try {
        await downloads.save({ filename, data: json });
        return 'saved';
      } catch (e) {
        const code = errorCode(e);
        if (code === 'declined') return 'declined';
        if (code === 'rate_limited') {
          notify('Đang có một hộp thoại lưu file khác. Thử lại sau giây lát.');
          return 'declined';
        }
        return 'failed';
      }
    }
    if (inClaude()) return 'failed';
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return 'saved';
  };

  const closeModal = () => setModal(null);

  // Mở trang Chương trình và cuộn tới chương trình được chọn ở Tổng quan.
  const focusProgramRef = useRef<string | null>(null);
  const showProgram = (id: string) => {
    setFilters({ q: '', country: '', status: 'all' });
    focusProgramRef.current = id;
    location.hash = 'chuong-trinh';
  };
  useEffect(() => {
    const id = focusProgramRef.current;
    if (route !== 'chuong-trinh' || !id) return;
    focusProgramRef.current = null;
    const el = document.getElementById(`prog-${id}`);
    el?.scrollIntoView({ block: 'center' });
    el?.querySelector<HTMLElement>('select')?.focus({ preventScroll: true });
  }, [route]);

  const conflict = sync.kind === 'conflict' ? sync.remote : null;

  return (
    <>
      <div className="band top">
        <claude-header className="wrap header">
          <div className="bar">
            <a className="brand" href="#tong-quan">
              Hồ sơ thạc sĩ
            </a>
            <span className="intake">{data.intake}</span>
            <span className={`sync sync-${sync.kind}`} role="status">
              {sync.kind === 'synced' && !sync.savedAt ? 'Đã kết nối' : SYNC_LABEL[sync.kind]}
            </span>
            {hist.past.length > 0 && (
              <button type="button" className="btn on-band small" onClick={undo}>
                Hoàn tác
              </button>
            )}
          </div>
        </claude-header>
        <nav className="wrap tabs" aria-label="Các trang">
          {ROUTES.map((r) => (
            <a key={r.id} href={`#${r.id}`} aria-current={route === r.id ? 'page' : undefined}>
              {r.label}
            </a>
          ))}
        </nav>
      </div>

      {conflict && (
        <div className="banner" role="alert">
          <div className="wrap banner-inner">
            <p>
              Bản trên Claude (sửa lúc {formatStamp(conflict.updatedAt) || 'không rõ'}) khác với bản trên trình duyệt này (sửa lúc{' '}
              {formatStamp(data.updatedAt) || 'không rõ'}). Chọn bản muốn giữ.
            </p>
            <div className="button-row">
              <button type="button" className="btn primary" onClick={() => engineRef.current?.resolveConflict('remote')}>
                Dùng bản trên Claude
              </button>
              <button type="button" className="btn" onClick={() => engineRef.current?.resolveConflict('local')}>
                Giữ bản trên máy này
              </button>
            </div>
          </div>
        </div>
      )}
      {(sync.kind === 'slow' || sync.kind === 'error') && (
        <div className="banner quiet" role="status">
          <div className="wrap banner-inner">
            <p>
              {sync.kind === 'slow'
                ? 'Chưa kết nối được bộ nhớ trên Claude. Bạn vẫn sửa được; thay đổi được giữ trên trình duyệt này.'
                : sync.message}
            </p>
            {sync.kind === 'error' && (
              <button type="button" className="btn" onClick={() => engineRef.current?.retry()}>
                Thử lại
              </button>
            )}
          </div>
        </div>
      )}

      <main id="main">
        {route === 'tong-quan' && (
          <Overview
            data={data}
            today={today}
            onToggleTask={(id) => {
              const t = data.tasks.find((x) => x.id === id);
              act({ type: 'task/toggle', id });
              if (t) notify(`Đã xong: ${t.title}`, true);
            }}
            onShowProgram={(p) => showProgram(p.id)}
          />
        )}
        {route === 'chuong-trinh' && (
          <Programs
            data={data}
            today={today}
            filters={filters}
            setFilters={setFilters}
            onAdd={() => setModal({ kind: 'program', draft: emptyProgramDraft(), isNew: true })}
            onEdit={(p) => setModal({ kind: 'program', draft: programToDraft(p), isNew: false })}
            onDelete={(p) => {
              act({ type: 'program/delete', id: p.id });
              notify(`Đã xoá ${p.school || p.name}`, true);
            }}
            onStatus={(id, status) => act({ type: 'program/status', id, status })}
          />
        )}
        {route === 'so-sanh' && (
          <Compare
            data={data}
            metric={filters.metric}
            setMetric={(metric) => setFilters({ metric })}
            onWeights={(weights) => act({ type: 'weights/set', weights })}
          />
        )}
        {route === 'lo-trinh' && (
          <Roadmap
            data={data}
            today={today}
            filters={filters}
            setFilters={setFilters}
            onToggle={(id) => act({ type: 'task/toggle', id })}
            onAdd={() => setModal({ kind: 'task', draft: emptyTaskDraft(), isNew: true })}
            onEdit={(t) => setModal({ kind: 'task', draft: taskToDraft(t), isNew: false })}
            onDelete={(t) => {
              act({ type: 'task/delete', id: t.id });
              notify(`Đã xoá việc: ${t.title}`, true);
            }}
          />
        )}
        {route === 'hoc-bong' && (
          <Scholarships
            data={data}
            filters={filters}
            setFilters={setFilters}
            onAdd={() => setModal({ kind: 'scholarship', draft: emptyScholarshipDraft(), isNew: true })}
            onEdit={(s) => setModal({ kind: 'scholarship', draft: { ...s }, isNew: false })}
            onDelete={(s) => {
              act({ type: 'scholarship/delete', id: s.id });
              notify(`Đã xoá ${s.name}`, true);
            }}
            onStatus={(id, status) => act({ type: 'scholarship/status', id, status })}
          />
        )}
        {route === 'du-lieu' && (
          <DataView
            data={data}
            sync={sync}
            canDownload={downloads !== null || !inClaude()}
            onIntake={(intake) => act({ type: 'intake/set', intake })}
            onRates={(rates) => act({ type: 'rates/set', rates })}
            onDownload={download}
            onImport={(imported) => setModal({ kind: 'import', data: imported })}
            onReset={() => setModal({ kind: 'reset' })}
            onRetry={() => engineRef.current?.retry()}
          />
        )}
      </main>

      <footer className="wrap footer">
        <p>
          Dữ liệu mẫu tra cứu tháng 12/2026; hạn nộp là dự kiến. Kiểm tra lại trên trang của trường trước khi nộp.
        </p>
      </footer>

      {modal?.kind === 'program' && (
        <Modal title={modal.isNew ? 'Thêm chương trình' : 'Sửa chương trình'} onClose={closeModal}>
          <ProgramForm
            draft={modal.draft}
            isNew={modal.isNew}
            onChange={(draft) => setModal({ ...modal, draft })}
            onCancel={closeModal}
            onSave={(program) => {
              act({ type: 'program/save', program });
              closeModal();
              notify(modal.isNew ? `Đã thêm ${program.school || program.name}` : 'Đã lưu thay đổi', true);
            }}
          />
        </Modal>
      )}
      {modal?.kind === 'task' && (
        <Modal title={modal.isNew ? 'Thêm việc' : 'Sửa việc'} onClose={closeModal}>
          <TaskForm
            draft={modal.draft}
            isNew={modal.isNew}
            onChange={(draft) => setModal({ ...modal, draft })}
            onCancel={closeModal}
            onSave={(task) => {
              act({ type: 'task/save', task });
              closeModal();
              notify(modal.isNew ? 'Đã thêm việc' : 'Đã lưu thay đổi', true);
            }}
          />
        </Modal>
      )}
      {modal?.kind === 'scholarship' && (
        <Modal title={modal.isNew ? 'Thêm học bổng' : 'Sửa học bổng'} onClose={closeModal}>
          <ScholarshipForm
            draft={modal.draft}
            isNew={modal.isNew}
            onChange={(draft) => setModal({ ...modal, draft })}
            onCancel={closeModal}
            onSave={(scholarship) => {
              act({ type: 'scholarship/save', scholarship });
              closeModal();
              notify(modal.isNew ? 'Đã thêm học bổng' : 'Đã lưu thay đổi', true);
            }}
          />
        </Modal>
      )}
      {modal?.kind === 'reset' && (
        <Confirm
          title="Khôi phục dữ liệu mẫu?"
          confirmLabel="Khôi phục"
          onClose={closeModal}
          onConfirm={() => {
            act({ type: 'data/replace', data: seedData() });
            closeModal();
            notify('Đã khôi phục dữ liệu mẫu', true);
          }}
        >
          <p>Toàn bộ chương trình, việc và học bổng hiện tại sẽ được thay bằng dữ liệu mẫu. Bạn có thể hoàn tác ngay sau đó.</p>
        </Confirm>
      )}
      {modal?.kind === 'import' && (
        <ImportConfirm
          data={modal.data}
          onClose={closeModal}
          onConfirm={() => {
            act({ type: 'data/replace', data: modal.data });
            closeModal();
            notify('Đã nhập dữ liệu', true);
          }}
        />
      )}

      <Toast toast={toast} onUndo={undo} onClose={() => setToast(null)} />
    </>
  );
}

function ImportConfirm({ data, onClose, onConfirm }: { data: AppData; onClose: () => void; onConfirm: () => void }) {
  return (
    <Confirm title="Nhập dữ liệu này?" confirmLabel="Thay bằng dữ liệu nhập" onClose={onClose} onConfirm={onConfirm}>
      <p>
        File có {data.programs.length} chương trình, {data.tasks.length} việc và {data.scholarships.length} học bổng
        {data.updatedAt ? `, sửa lần cuối lúc ${formatStamp(data.updatedAt)}` : ''}. Dữ liệu hiện tại sẽ được thay thế; bạn có thể hoàn tác ngay sau đó.
      </p>
    </Confirm>
  );
}

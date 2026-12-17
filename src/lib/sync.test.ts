import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedData } from '../data/seed';
import type { AppData } from '../types';
import { SyncEngine, type DocRef, type SnapshotLike, type SyncStatus } from './sync';

type Next = (s: SnapshotLike) => void;
type Err = (e: { code: string }) => void;

function fakeRef() {
  const ref = {
    next: null as Next | null,
    error: null as Err | null,
    writes: [] as Record<string, unknown>[],
    failNext: [] as string[],
    onSnapshot(next: Next, error?: Err) {
      ref.next = next;
      ref.error = error ?? null;
      return () => {
        ref.next = null;
      };
    },
    async set(data: Record<string, unknown>) {
      const code = ref.failNext.shift();
      if (code) throw { code, message: code };
      ref.writes.push(data);
    },
    emit(data: AppData | null, meta: Partial<SnapshotLike['metadata']> = {}) {
      ref.next?.({
        exists: data !== null,
        data: () => (data ? (JSON.parse(JSON.stringify(data)) as Record<string, unknown>) : undefined),
        metadata: { fromCache: false, hasPendingWrites: false, ...meta },
      });
    },
  };
  return ref;
}

function setup(opts: { unsynced?: boolean; local?: AppData } = {}) {
  const ref = fakeRef();
  const state = { local: opts.local ?? seedData(), unsynced: opts.unsynced ?? false, statuses: [] as SyncStatus[] };
  const adopt = vi.fn((d: AppData) => {
    state.local = d;
  });
  const engine = new SyncEngine({
    ref: ref as unknown as DocRef,
    getLocal: () => state.local,
    isUnsynced: () => state.unsynced,
    setUnsynced: (v) => {
      state.unsynced = v;
    },
    adopt,
    onStatus: (s) => state.statuses.push(s),
    debounceMs: 100,
    random: () => 0,
  });
  engine.start();
  const edit = (change: (d: AppData) => AppData) => {
    state.local = change(state.local);
    state.unsynced = true;
    engine.notifyLocalChange();
  };
  return { ref, state, adopt, engine, edit, last: () => state.statuses.at(-1)! };
}

const toggled = (d: AppData): AppData => ({
  ...d,
  tasks: d.tasks.map((t, i) => (i === 0 ? { ...t, done: !t.done } : t)),
  updatedAt: new Date().toISOString(),
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('SyncEngine', () => {
  it('không ghi dữ liệu mẫu khi chưa có gì trên Claude', async () => {
    const t = setup();
    t.ref.emit(null);
    await vi.runAllTimersAsync();
    expect(t.ref.writes).toHaveLength(0);
    expect(t.last().kind).toBe('synced');
  });

  it('bỏ qua bản lưu tạm, chờ bản máy chủ xác nhận', async () => {
    const t = setup();
    const remote = { ...seedData(), intake: 'Từ thiết bị khác' };
    t.ref.emit(remote, { fromCache: true });
    expect(t.adopt).not.toHaveBeenCalled();
    t.ref.emit(remote);
    expect(t.adopt).toHaveBeenCalledTimes(1);
    expect(t.state.local.intake).toBe('Từ thiết bị khác');
  });

  it('không ghi thay đổi trước khi đọc xong; đọc xong mà Claude trống thì ghi', async () => {
    const t = setup();
    t.edit(toggled);
    await vi.advanceTimersByTimeAsync(500);
    expect(t.ref.writes).toHaveLength(0);
    t.ref.emit(null);
    await vi.runAllTimersAsync();
    expect(t.ref.writes).toHaveLength(1);
    expect(t.state.unsynced).toBe(false);
  });

  it('hỏi người dùng khi cả hai bên đều có thay đổi', async () => {
    const t = setup({ unsynced: true, local: toggled(seedData()) });
    const remote = { ...seedData(), intake: 'Bản trên Claude' };
    t.ref.emit(remote);
    expect(t.last().kind).toBe('conflict');
    t.edit(toggled);
    await vi.runAllTimersAsync();
    expect(t.ref.writes).toHaveLength(0);
    t.engine.resolveConflict('local');
    await vi.runAllTimersAsync();
    expect(t.ref.writes).toHaveLength(1);
    expect(t.adopt).not.toHaveBeenCalled();
  });

  it('chọn bản trên Claude khi có xung đột', () => {
    const t = setup({ unsynced: true, local: toggled(seedData()) });
    const remote = { ...seedData(), intake: 'Bản trên Claude' };
    t.ref.emit(remote);
    t.engine.resolveConflict('remote');
    expect(t.state.local.intake).toBe('Bản trên Claude');
    expect(t.state.unsynced).toBe(false);
  });

  it('gộp các thay đổi liên tiếp và chỉ ghi một lần mỗi lúc', async () => {
    const t = setup();
    t.ref.emit(null);
    t.edit(toggled);
    t.edit(toggled);
    t.edit(toggled);
    await vi.advanceTimersByTimeAsync(150);
    expect(t.ref.writes).toHaveLength(1);
    expect((t.ref.writes[0].tasks as { done: boolean }[])[0].done).toBe(true);
  });

  it('nhận thay đổi từ thiết bị khác khi máy này không có gì đang chờ', async () => {
    const t = setup();
    t.ref.emit(null);
    const other = { ...seedData(), intake: 'Laptop' };
    t.ref.emit(other);
    expect(t.state.local.intake).toBe('Laptop');
    t.ref.emit(t.state.local, { hasPendingWrites: true });
    expect(t.adopt).toHaveBeenCalledTimes(1);
  });

  it('báo kết nối chậm sau 10 giây', async () => {
    const t = setup();
    await vi.advanceTimersByTimeAsync(10_001);
    expect(t.last().kind).toBe('slow');
    t.ref.emit(null);
    expect(t.last().kind).toBe('synced');
  });

  it('thử lại một lần khi máy chủ tạm lỗi, rồi báo lỗi', async () => {
    const t = setup();
    t.ref.emit(null);
    t.ref.failNext.push('unavailable');
    t.edit(toggled);
    await vi.runAllTimersAsync();
    expect(t.ref.writes).toHaveLength(1);
    t.ref.failNext.push('unavailable', 'unavailable');
    t.edit(toggled);
    await vi.runAllTimersAsync();
    expect(t.last()).toMatchObject({ kind: 'error' });
    expect(t.state.unsynced).toBe(true);
  });

  it('chuyển sang chỉ lưu trên máy khi mất quyền dùng bộ nhớ', async () => {
    const t = setup();
    t.ref.error?.({ code: 'revoked' });
    expect(t.last().kind).toBe('local-only');
    t.edit(toggled);
    await vi.runAllTimersAsync();
    expect(t.ref.writes).toHaveLength(0);
  });
});

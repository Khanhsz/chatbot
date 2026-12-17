/*
 * Đồng bộ toàn bộ dữ liệu với một tài liệu riêng của người xem trên Claude
 * (data/users/<id>/state). Quy tắc:
 * - Không bao giờ ghi trước khi có một lần đọc được máy chủ xác nhận (fromCache false).
 * - Không ghi dữ liệu mẫu chỉ vì app vừa mở: chỉ ghi khi người dùng đã sửa.
 * - Nếu máy này có thay đổi chưa lưu mà bản trên Claude lại khác, hỏi người dùng giữ bản nào.
 * - Mỗi lúc chỉ một lần ghi; các thay đổi liên tiếp được gộp lại.
 */
import type { AppData } from '../types';
import { errorCode } from './platform';
import { parseAppData, sameContent } from './validate';

export interface SnapshotLike {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
}

export interface DocRef {
  onSnapshot(next: (s: SnapshotLike) => void, error?: (e: { code: string; message?: string }) => void): () => void;
  set(data: Record<string, unknown>): Promise<void>;
}

export type SyncStatus =
  | { kind: 'local' }
  | { kind: 'local-only' }
  | { kind: 'connecting' }
  | { kind: 'slow' }
  | { kind: 'synced'; savedAt: string | null }
  | { kind: 'saving' }
  | { kind: 'error'; message: string }
  | { kind: 'conflict'; remote: AppData };

export interface SyncOptions {
  ref: DocRef;
  getLocal(): AppData;
  isUnsynced(): boolean;
  setUnsynced(value: boolean): void;
  adopt(data: AppData): void;
  onStatus(status: SyncStatus): void;
  /** Mốc thời gian (ms) mà sau đó, nếu chưa đọc được, báo là kết nối chậm. */
  deadline?: number;
  debounceMs?: number;
  now?: () => number;
  random?: () => number;
}

const TERMINAL = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed'];

export function writeErrorMessage(code: string): string {
  switch (code) {
    case 'quota_exceeded':
      return 'Bộ nhớ trên Claude đã đầy. Thay đổi vẫn còn trên trình duyệt này.';
    case 'invalid_argument':
    case 'transform_error':
      return 'Dữ liệu vượt giới hạn 256 KB của bộ nhớ trên Claude. Hãy rút gọn ghi chú.';
    case 'resource_exhausted':
      return 'Ghi quá nhanh. App sẽ thử lại ở lần sửa sau.';
    default:
      return TERMINAL.includes(code)
        ? 'Mất kết nối với bộ nhớ trên Claude. Thay đổi chỉ lưu trên trình duyệt này.'
        : 'Chưa lưu được lên Claude. Thay đổi vẫn còn trên trình duyệt này.';
  }
}

export class SyncEngine {
  private unsub: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private definitive = false;
  private inFlight = false;
  private again = false;
  private stopped = false;
  private dead = false;
  private resubscribed = false;
  private conflict: AppData | null = null;
  private readonly o: SyncOptions;

  constructor(options: SyncOptions) {
    this.o = options;
  }

  private now(): number {
    return (this.o.now ?? Date.now)();
  }

  private setStatus(status: SyncStatus): void {
    if (!this.stopped) this.o.onStatus(status);
  }

  start(): void {
    this.setStatus({ kind: 'connecting' });
    const wait = Math.max(0, (this.o.deadline ?? this.now() + 10_000) - this.now());
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.definitive && !this.dead) this.setStatus({ kind: 'slow' });
    }, wait);
    this.subscribe();
  }

  stop(): void {
    this.stopped = true;
    this.unsub?.();
    this.unsub = null;
    if (this.timer) clearTimeout(this.timer);
    if (this.debounce) clearTimeout(this.debounce);
    this.timer = this.debounce = null;
  }

  /** Gọi sau mỗi thay đổi do người dùng tạo ra (đã lưu vào trình duyệt). */
  notifyLocalChange(): void {
    if (this.stopped || this.dead || !this.definitive || this.conflict) return;
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      this.debounce = null;
      this.write();
    }, this.o.debounceMs ?? 800);
  }

  resolveConflict(choice: 'remote' | 'local'): void {
    const remote = this.conflict;
    if (!remote) return;
    this.conflict = null;
    if (choice === 'remote') {
      this.o.setUnsynced(false);
      this.o.adopt(remote);
      this.setStatus({ kind: 'synced', savedAt: remote.updatedAt });
    } else {
      this.write();
    }
  }

  /** Thử ghi lại sau lỗi. */
  retry(): void {
    if (this.definitive && !this.dead && !this.conflict) this.write();
  }

  private subscribe(): void {
    try {
      this.unsub = this.o.ref.onSnapshot(
        (s) => this.onSnapshot(s),
        (e) => this.onError(e),
      );
    } catch (e) {
      this.onError({ code: errorCode(e) });
    }
  }

  private onError(e: { code: string }): void {
    if (this.stopped) return;
    this.unsub = null;
    if (e.code === 'unavailable' && !this.resubscribed) {
      this.resubscribed = true;
      setTimeout(() => {
        if (!this.stopped) this.subscribe();
      }, 3000);
      if (!this.definitive) this.setStatus({ kind: 'slow' });
      return;
    }
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.dead = true;
    this.setStatus({ kind: 'local-only' });
  }

  private onSnapshot(s: SnapshotLike): void {
    if (this.stopped) return;
    // Bản lưu tạm từ lần trước có thể cũ hơn thiết bị khác: chờ bản máy chủ xác nhận.
    if (s.metadata.fromCache) return;
    // Lần ghi của chính máy này, chưa được xác nhận.
    if (s.metadata.hasPendingWrites) return;
    const remote = s.exists ? parseAppData(s.data()) : null;
    const local = this.o.getLocal();

    if (!this.definitive) {
      this.definitive = true;
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
      if (remote) {
        if (sameContent(remote, local)) {
          this.o.setUnsynced(false);
          this.setStatus({ kind: 'synced', savedAt: remote.updatedAt });
        } else if (!this.o.isUnsynced()) {
          this.o.adopt(remote);
          this.setStatus({ kind: 'synced', savedAt: remote.updatedAt });
        } else {
          this.conflict = remote;
          this.setStatus({ kind: 'conflict', remote });
        }
      } else if (this.o.isUnsynced()) {
        this.write();
      } else {
        this.setStatus({ kind: 'synced', savedAt: null });
      }
      return;
    }

    if (!remote) return;
    if (this.conflict) {
      if (sameContent(remote, local)) {
        this.conflict = null;
        this.o.setUnsynced(false);
        this.setStatus({ kind: 'synced', savedAt: remote.updatedAt });
      } else {
        this.conflict = remote;
        this.setStatus({ kind: 'conflict', remote });
      }
      return;
    }
    if (sameContent(remote, local)) return;
    // Thay đổi của máy này sắp được ghi và sẽ là bản mới nhất.
    if (this.inFlight || this.debounce) return;
    if (this.o.isUnsynced()) {
      this.conflict = remote;
      this.setStatus({ kind: 'conflict', remote });
      return;
    }
    this.o.adopt(remote);
    this.setStatus({ kind: 'synced', savedAt: remote.updatedAt });
  }

  private write(): void {
    if (this.stopped || this.dead) return;
    if (this.inFlight) {
      this.again = true;
      return;
    }
    this.inFlight = true;
    this.setStatus({ kind: 'saving' });
    const data = this.o.getLocal();
    const body = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
    const attempt = async (retried: boolean): Promise<void> => {
      try {
        await this.o.ref.set(body);
        if (sameContent(this.o.getLocal(), data)) this.o.setUnsynced(false);
        this.setStatus({ kind: 'synced', savedAt: data.updatedAt });
      } catch (e) {
        const code = errorCode(e);
        if (code === 'unavailable' && !retried) {
          const delay = 500 + Math.floor((this.o.random ?? Math.random)() * 1000);
          await new Promise((r) => setTimeout(r, delay));
          if (!this.stopped) return attempt(true);
          return;
        }
        if (TERMINAL.includes(code)) this.dead = true;
        this.setStatus({ kind: 'error', message: writeErrorMessage(code) });
      }
    };
    void attempt(false).finally(() => {
      this.inFlight = false;
      if (this.again && !this.stopped) {
        this.again = false;
        this.write();
      }
    });
  }
}

import { useEffect } from 'react';

export interface ToastMsg {
  id: number;
  text: string;
  undo?: boolean;
}

/** Vùng thông báo luôn có mặt để trình đọc màn hình đọc được nội dung mới. */
export function Toast({ toast, onUndo, onClose }: { toast: ToastMsg | null; onUndo: () => void; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, toast.undo ? 8000 : 4000);
    return () => clearTimeout(t);
    // Chỉ hẹn giờ lại khi có thông báo mới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast?.id]);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toast && (
        <div className="toast">
          <span>{toast.text}</span>
          {toast.undo && (
            <button type="button" className="btn on-ink" onClick={onUndo}>
              Hoàn tác
            </button>
          )}
          <button type="button" className="btn on-ink ghost" onClick={onClose}>
            Đóng
          </button>
        </div>
      )}
    </div>
  );
}

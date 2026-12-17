import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// Hàng đầu trang của Claude: thêm nút Chia sẻ, Bình luận và người đang xem sau các nút của app.
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'claude-header': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

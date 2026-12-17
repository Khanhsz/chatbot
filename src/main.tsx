import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { loadBoot } from './lib/boot';
import { getHot } from './lib/platform';

function start(hotData: unknown) {
  const el = document.getElementById('root');
  if (!el) return;
  createRoot(el).render(
    <StrictMode>
      <App boot={loadBoot(hotData)} />
    </StrictMode>,
  );
}

// Khi chạy trong Claude, chờ trạng thái được giữ lại từ phiên bản trước (nếu có) rồi mới dựng app.
const hot = getHot();
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});

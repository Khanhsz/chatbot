import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' để bản build mở được từ thư mục con, file:// hoặc dịch vụ hosting tĩnh.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});

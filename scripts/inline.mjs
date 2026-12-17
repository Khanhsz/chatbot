// Gộp bản build thành một file HTML duy nhất (dist-single/index.html) để đăng thành artifact trên Claude.
// Mọi lần thay thế dùng hàm, vì giá trị trả về của hàm không bị hiểu các mẫu $& hay $1.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
let html = readFileSync(join(dist, 'index.html'), 'utf8');
let js = '';

html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g, (_, file) => {
  const css = readFileSync(join(dist, file), 'utf8');
  if (/<\/style/i.test(css)) throw new Error('CSS chứa </style');
  return `<style>${css}</style>`;
});

html = html.replace(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>\s*/g, (_, file) => {
  js = readFileSync(join(dist, file), 'utf8');
  return '';
});
if (!js) throw new Error('Không tìm thấy file JS trong dist/index.html');
html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, () => '');

// Trong <script>, "</script" hoặc "<!--" làm trình duyệt hiểu sai; \x3C vẫn là "<" trong chuỗi và regex.
js = js.replace(/<\/script/gi, () => '\\x3C/script').replace(/<!--/g, () => '\\x3C!--');

// Script để cuối <body>, sau phần chữ hiện trong lúc tải.
html = html.replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
if (/\.\/assets\//.test(html)) throw new Error('Còn tham chiếu tới ./assets/');

mkdirSync('dist-single', { recursive: true });
writeFileSync('dist-single/index.html', html);
console.log(`dist-single/index.html: ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);

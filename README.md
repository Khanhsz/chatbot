# Hồ sơ thạc sĩ

Ứng dụng web nhỏ để theo dõi hồ sơ du học thạc sĩ ngành kinh tế, kinh doanh và phân tích dữ liệu ở châu Âu, Mỹ và Canada. Ứng dụng có giao diện tiếng Việt và chạy hoàn toàn trên trình duyệt, không cần máy chủ.

## Tính năng

- **Tổng quan:**
  - Việc cần làm tiếp theo và số ngày còn lại.
  - Hạn nộp gần nhất.
  - Lịch theo tháng gồm các hạn nộp và việc cần làm.
  - Ba chương trình đứng đầu theo trọng số hiện tại.
- **Chương trình:**
  - Thêm, sửa, xoá chương trình.
  - Lọc theo quốc gia và trạng thái; sắp xếp theo hạn nộp, chi phí hoặc điểm.
  - Học phí được quy ra USD theo tỷ giá bạn đặt.
- **So sánh:** xếp hạng chương trình theo bốn tiêu chí có trọng số: chi phí, thời gian được ở lại làm việc, thời lượng và mức ưu tiên của bạn.
- **Lộ trình:** việc cần làm, nhóm theo tháng; đánh dấu việc đã xong.
- **Học bổng:** điều kiện, hạn nộp và trạng thái của từng học bổng.
- **Dữ liệu:**
  - Đặt kỳ nhập học và tỷ giá.
  - Sao lưu ra file JSON và khôi phục từ file.
  - Quay về dữ liệu mẫu.
- **Tiện ích chung:**
  - Hoàn tác bằng nút trên đầu trang hoặc Ctrl+Z.
  - Giao diện sáng và tối theo cài đặt của máy.
  - Dùng được trên điện thoại.

## Dữ liệu mẫu

Ứng dụng có sẵn 13 chương trình, 20 việc và 8 học bổng, được tra cứu vào tháng 12/2026 cho kỳ nhập học mùa thu 2028.

- Hạn nộp và học phí là số liệu dự kiến, phần lớn dựa trên chu kỳ tuyển sinh trước.
- Mọi chương trình đều được gắn nhãn "Cần kiểm tra". Hãy xem lại trên trang chính thức của trường trước khi nộp hồ sơ.
- Việc "Tốt nghiệp đại học" chưa có ngày. Hãy điền ngày tốt nghiệp của bạn.

## Dữ liệu được lưu ở đâu

- **Mở trong trình duyệt** (chạy local hoặc đưa lên host tĩnh):
  - Dữ liệu nằm trong localStorage của chính trình duyệt đó.
  - Xoá dữ liệu trình duyệt là mất dữ liệu, nên thỉnh thoảng hãy tải file JSON về để sao lưu.
- **Mở dưới dạng artifact trên Claude:**
  - Dữ liệu được lưu thêm vào bộ nhớ riêng của người xem trên Claude. Mỗi người một bản, chỉ người đó xem được.
  - Mở trên thiết bị khác vẫn thấy dữ liệu.
  - Khi bản trên máy và bản trên Claude khác nhau, ứng dụng hỏi bạn muốn giữ bản nào.
  - Ứng dụng không lưu dữ liệu mẫu lên Claude khi vừa mở; chỉ lưu sau khi bạn sửa.

## Chạy trên máy

Cần Node.js 20 trở lên. Ứng dụng đã được thử với Node 22.

Cài thư viện:

```bash
npm install
```

Chạy bản phát triển:

```bash
npm run dev
```

Sau đó mở địa chỉ mà Vite in ra, thường là http://localhost:5173.

## Kiểm tra

Chạy test logic (ngày tháng, tiền tệ, chấm điểm, lịch, kiểm tra dữ liệu, hoàn tác, đồng bộ):

```bash
npm test
```

Kiểm tra kiểu TypeScript:

```bash
npm run typecheck
```

## Build

Build trang tĩnh vào thư mục `dist/`:

```bash
npm run build
```

Thư mục `dist/` đưa lên được mọi host tĩnh: Vercel, Netlify, GitHub Pages... Đường dẫn trong bản build là đường dẫn tương đối, nên trang chạy được cả khi đặt trong thư mục con.

Gộp toàn bộ ứng dụng thành một file `dist-single/index.html`, khoảng 300 KB:

```bash
npm run build:single
```

File này mở trực tiếp được bằng trình duyệt, hoặc dùng để đăng thành artifact.

## Cách chấm điểm ở trang So sánh

Chỉ các chương trình chưa bị loại (không ở trạng thái "Từ chối" hoặc "Bỏ qua") được tính.

1. Mỗi tiêu chí được đưa về thang 0–1 giữa các chương trình đang xét:
   - Chi phí rẻ nhất và thời lượng ngắn nhất được 1.
   - Thời gian ở lại làm việc dài nhất được 1.
   - Mức ưu tiên dùng thang cố định: cao 1, vừa hoặc chưa đặt 0,5, thấp 0.
2. Điểm = tổng (trọng số × điểm tiêu chí) ÷ tổng trọng số × 100.
3. Chương trình thiếu số liệu ở tiêu chí nào thì được 0 ở tiêu chí đó, và trang So sánh ghi rõ là thiếu.
4. Chi phí chỉ gồm học phí. Sinh hoạt phí chỉ được cộng vào khi mọi chương trình đang xét đều có số liệu này.

## Cấu trúc mã

- `src/types.ts`: kiểu dữ liệu.
- `src/data/seed.ts`: dữ liệu mẫu.
- `src/lib/`: phần logic, mỗi file có test đi kèm (`*.test.ts`):
  - ngày tháng và tiền tệ;
  - chấm điểm và lịch theo tháng;
  - kiểm tra dữ liệu nhập;
  - lịch sử hoàn tác;
  - lưu trên trình duyệt và đồng bộ với Claude.
- `src/components/`: các trang và form.
- `scripts/inline.mjs`: gộp bản build thành một file.

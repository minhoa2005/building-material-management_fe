# WMSD · Quản lý kho gạch Tân Thương

Đây là giao diện web của WMSD, hệ thống quản lý kho gạch ốp lát cho Tân Thương Tile. Nhân viên thao tác theo quyền của mình và theo dõi hàng theo lô, quy cách đóng gói và vị trí lưu trữ.

Dữ liệu và các nghiệp vụ kho được xử lý qua API của dự án. [WMSD Backend](https://github.com/minhoa2005/building-material-management)

## Nghiệp vụ chính

| Quy trình | Thao tác được hỗ trợ |
| --- | --- |
| Mua hàng, nhận hàng và cất hàng | Lập đề nghị bổ sung, theo dõi đơn mua, kiểm hàng theo đợt giao và cất hàng từ khu tập kết vào vị trí lưu trữ. |
| Bán hàng và xuất kho | Tiếp nhận yêu cầu của khách, kiểm tra lượng có thể bán, lấy hàng và ghi nhận xuất kho. |
| Chuyển vị trí trong kho | Chuyển một phần hoặc toàn bộ lượng hàng giữa các vị trí và ghi nhận số lượng thực tế. |
| Kiểm kê | Lập kế hoạch, ghi nhận số đếm, yêu cầu đếm lại khi cần và chốt kết quả. |
| Khách trả hàng | Duyệt đề nghị trả, tiếp nhận và kiểm tra hàng trả theo từng đợt. |
| Trả hàng nhà cung cấp | Lập và duyệt đề nghị, lấy hàng, đóng gói và ghi nhận xuất trả. |

Giao diện còn hỗ trợ quản lý danh mục và tồn đầu kỳ, tra cứu tồn kho, xem sơ đồ kho 2D/3D và theo dõi báo cáo nhập xuất tồn.

## Công nghệ

- **Giao diện** dùng React 19, TypeScript, Vite và React Router.
- **Thành phần giao diện** dùng Ant Design, Tailwind CSS và Three.js cho sơ đồ kho 3D.
- **Dữ liệu từ API** được tải và lưu đệm qua Redux Toolkit và RTK Query.
- **Kiểm thử** dùng Vitest, React Testing Library và MSW.

## Chạy tại máy cá nhân

Chuẩn bị Git, Node.js 26 để chạy đồng bộ với backend và pnpm theo phiên bản khai báo trong dự án. [package.json](package.json)

### 1. Khởi động backend

Làm theo hướng dẫn backend với `PORT=3333` và `APP_URL=http://localhost:5173`. Kiểm tra API tại `http://localhost:3333/api/health` trước khi chạy giao diện. [Hướng dẫn khởi động backend](https://github.com/minhoa2005/building-material-management/blob/main/README.md#1-khởi-động-backend)

### 2. Khởi động giao diện web

Clone frontend vào thư mục cạnh backend và tạo cấu hình local. [.env.example](.env.example)

```bash
git clone https://github.com/minhoa2005/building-material-management_fe.git
cd building-material-management_fe
pnpm install --frozen-lockfile
cp .env.example .env
```

Điền các giá trị sau vào `.env` để Vite chuyển tiếp yêu cầu `/api` tới backend local.

```dotenv
VITE_API_URL=/api
VITE_API_PROXY_TARGET=http://127.0.0.1:3333
VITE_ENABLE_MOCKS=false
```

```bash
pnpm dev --port 5173
```

Mở `http://localhost:5173` và đăng nhập bằng tài khoản đã được thiết lập trong cơ sở dữ liệu phát triển. Lệnh trên chỉ định cổng `5173` để khớp với `APP_URL` của backend. Nếu chạy `pnpm dev` mặc định, Vite dùng cổng `3334`.

Khi triển khai, đặt `VITE_API_URL` theo địa chỉ API của môi trường trước khi chạy `pnpm build`. Proxy Vite chỉ áp dụng khi phát triển local.

## Cấu trúc mã nguồn

| Thư mục | Nội dung |
| --- | --- |
| [`src/app/`](src/app) | Khung ứng dụng, router, điều hướng theo quyền và Redux store. |
| [`src/features/`](src/features) | Màn hình và mã gọi API theo từng nhóm nghiệp vụ. |
| [`src/shared/`](src/shared) | Thành phần giao diện, hook và các tiện ích dùng chung. |
| [`src/config/`](src/config) | Thương hiệu, màu sắc và cấu hình giao diện. |
| [`test/`](test) | Kiểm thử frontend và cấu hình MSW. |

## Kiểm thử và tài liệu

```bash
pnpm typecheck  # Kiểm tra kiểu TypeScript
pnpm lint       # Kiểm tra quy tắc mã nguồn
pnpm test       # Chạy bộ kiểm thử Vitest
pnpm build      # Kiểm tra kiểu và tạo bản build triển khai
```

- Quy trình, vai trò và kết quả của từng bước. [Sổ tay nghiệp vụ](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/README.md)
- Tra chức năng theo mã UC. [Danh mục use case](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/USE_CASES.md)
- Quy tắc bố cục và thành phần giao diện. [Hướng dẫn thiết kế](DESIGN.md)
- Quy ước tổ chức mã nguồn và đặt kiểm thử. [Hướng dẫn phát triển frontend](AGENTS.md)

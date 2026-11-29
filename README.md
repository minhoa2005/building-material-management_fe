# Tân Thương

Frontend quản lý kinh doanh và kho gạch ốp lát Tân Thương.

Tên thương hiệu hiển thị được cấu hình tại `src/config/branding.ts`; metadata của trang chính nằm trong `index.html`. Tiêu đề tab, tên ứng dụng, logo chữ và nội dung thương hiệu dùng Tân Thương. Giữ nguyên định danh đăng nhập và các khóa lưu trữ để tương thích tài khoản/dữ liệu hiện có.

## Tech Stack

- **React 19** + **TypeScript** (strict) + **Vite**
- **React Router** (data routing, lazy load, RBAC)
- **Redux Toolkit** + **RTK Query** (server state, caching)
- **Ant Design** (UI primitives qua wrapper `@shared/ui`) + **Tailwind CSS**
- **Vitest** + **React Testing Library** + **MSW**
- **pnpm**

## Cấu trúc thư mục

```text
src/
├── app/                  # Khởi động & kết nối app (Router, Store, Layout, Error handling, Pages hệ thống)
│   ├── App.tsx
│   ├── MainLayout.tsx
│   ├── router.tsx
│   ├── routes.config.ts  # Khai báo route tập trung (RBAC, redirect, lazy loading, sidebar meta)
│   ├── store.ts          # Redux store (baseApi + errorMiddleware)
│   ├── errorMiddleware.ts
│   └── pages/            # NotFoundPage (404), ForbiddenPage (403)
├── config/               # Single source of truth cho branding, màu sắc, theme token
│   ├── branding.ts
│   ├── colors.ts
│   └── theme.ts
├── features/             # Modules nghiệp vụ độc lập (chỉ export qua index.ts)
│   └── orders/
│       ├── api/          # ordersApi.ts (inject vào baseApi), orderMapping.ts
│       ├── components/   # OrderPage.tsx, OrderTable.tsx, OrderDetail.tsx
│       ├── lib/          # Logic thuần riêng feature (orderStatus.ts)
│       ├── types.ts      # DTO & Domain types
│       ├── constants.ts
│       └── index.ts      # Public API duy nhất của feature
├── shared/
│   ├── ui/               # Controls bọc Antd (Button, Input, Select, Table, Modal, Tag, Space, Tooltip)
│   ├── components/       # Presentational components (PageContainer, PageHeader, SectionCard)
│   ├── hooks/            # Hooks dùng chung (useDebounce)
│   └── lib/              # apiClient (baseApi), formatters (currency, date)
mocks/                    # MSW handlers mock API
test/                     # Test setup & MSW node server
```

## Dependency Rules

Luồng import một chiều bắt buộc:

$$\text{app} \longrightarrow \text{features} \longrightarrow \text{shared} \longrightarrow \text{config}$$

- `shared` **không bao giờ** import từ `features`.
- Feature không deep-import code nội bộ của feature khác (chỉ qua `@features/<name>`).
- UI component không gọi API trực tiếp; Page/Container điều phối dữ liệu.
- Feature không import trực tiếp từ `antd`; dùng wrapper qua `@shared/ui`.

## Path Aliases

| Alias | Đường dẫn |
|---|---|
| `@app/*` | `src/app/*` |
| `@features/*` | `src/features/*` |
| `@shared/*` | `src/shared/*` |
| `@config/*` | `src/config/*` |
| `@test/*` | `test/*` |

## Scripts

```bash
pnpm dev        # Chạy dev server Vite
pnpm build      # Typecheck & build production
pnpm typecheck  # Kiểm tra kiểu TypeScript (tsc --noEmit)
pnpm lint       # Kiểm tra chuẩn code (eslint .)
pnpm test       # Chạy unit & integration test (vitest run)
pnpm test:jest  # Chạy các test Jest trong test/jest/
```

Đặt test Jest trong `test/jest/` với đuôi `.jest.ts` hoặc `.jest.tsx`. `jest.config.mjs` nạp alias từ `tsconfig.json` và dùng jsdom cho test React.

## Contract bổ sung hàng và thông báo — 3.3.0

`src/features/owner/replenishmentContracts.ts` mô tả một form điền sẵn, nguồn SO-line/kiểm kê, evaluationKey và quantity dạng decimal string. `src/features/notifications/types.ts` mô tả Notification theo recipient và readAt. Đây là contract chuẩn bị tích hợp theo [đề xuất](../be/git_doc/docs/03_thiet_ke/De_xuat_bo_sung_hang_theo_nguon_2026-10-27.md); chưa có API/consumer/UI thông báo chạy thật. ownerTypes/ownerStore vẫn dùng định dạng demo local và cần adapter khi nối HTTP.

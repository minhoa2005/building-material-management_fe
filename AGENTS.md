# Repository Guidelines

## Project Structure & Module Organization

This is a React 19, TypeScript, and Vite frontend using Redux Toolkit, Ant Design, and Tailwind CSS.

- `src/app/`: routing, layouts, store, authentication wiring, and error handling.
- `src/features/`: business modules (`accounts`, `auth`, `orders`, `owner`, `roles`); expose public APIs through `index.ts`.
- `src/shared/`: reusable UI wrappers, components, hooks, and utilities.
- `src/config/`: branding, colors, and theme tokens.
- `src/index.css`: global styles; `dist/` contains generated build output.
- Tests live beside source files. `test/setup.ts` initializes tests; `test/msw/server.ts` and `mocks/handlers.ts` provide mock API support.

Keep imports flowing `app → features → shared → config`. Access other features through their public exports. Use `@shared/ui` wrappers instead of importing Ant Design directly into features; keep API orchestration in pages or containers.

## Build, Test, and Development Commands

- `pnpm install`: install dependencies using the existing lockfile.
- `pnpm dev`: start the Vite development server.
- `pnpm build`: type-check and create the production build in `dist/`.
- `pnpm preview`: serve the production build locally.
- `pnpm typecheck`: run strict TypeScript checks without emitting files.
- `pnpm lint`: run ESLint, including TypeScript and React Hooks rules.
- `pnpm test`: run the Vitest suite once.
- `pnpm test src/shared/lib/format.test.ts`: run a focused test file.

## Coding Style & Naming Conventions

Match existing two-space indentation, single quotes, and semicolons. Use PascalCase for component files, camelCase for utilities, and `use` prefixes for hooks. Prefer configured aliases such as `@shared/*` and `@features/*`. TypeScript is strict; prefix deliberately unused parameters with `_`. No dedicated formatter is configured. Reuse existing utilities before adding abstractions or dependencies.

## UI/UX & Component Guidelines (Quy Tắc Dùng Component Có Sẵn)

- **TUYỆT ĐỐI KHÔNG dùng thẻ HTML mặc định / native elements trong màn hình & features**:
  - Không dùng thẻ `<button>` mặc định → **Bắt buộc dùng `<Button>` từ `@shared/ui`**.
  - Không dùng thẻ `<input>` mặc định → **Bắt buộc dùng `<Input>` hoặc các biến thể từ `@shared/ui`**.
  - Không dùng thẻ `<select>` mặc định → **Bắt buộc dùng `<Select>` từ `@shared/ui`**.
  - Không dùng thẻ `<table>` mặc định → **Bắt buộc dùng `<Table>` từ `@shared/ui`**.
  - Không dùng thẻ `<dialog>` mặc định → **Bắt buộc dùng `<Dialog>` từ `@shared/ui`**.
  - Không dùng thẻ `<textarea>` mặc định → **Bắt buộc dùng `<Input.TextArea>` từ `@shared/ui`**.
  - Không dùng thẻ `<input type="checkbox">` mặc định → **Bắt buộc dùng `<Checkbox>` từ `@shared/ui`**.

- **TUYỆT ĐỐI KHÔNG import trực tiếp thư viện bên ngoài (Ant Design / antd) trong `features/` hay `pages/`**:
  - Toàn bộ UI components đều phải thông qua các wrapper đã chuẩn hóa tại `@shared/ui` để đảm bảo tính nhất quán về giao diện và hành vi.

- **Chuẩn hóa thanh tìm kiếm & bộ lọc trên các màn hình danh sách**:
  - Mọi màn hình danh sách dữ liệu bắt buộc dùng `@shared/ui/SearchFilterInput` căn bên phải và `@shared/ui/AdvancedSearchDrawer` bay ra từ bên phải cho các tiêu chí lọc nâng cao.
  - Hiển thị các tiêu chí lọc đang kích hoạt bằng component `<Tag>` từ `@shared/ui` có nút đóng `(x)` bên dưới thanh tìm kiếm.

- **Quy tắc phối màu 60-30-10 (Tối đa 3 màu sắc trên 1 màn hình)**:
  Mỗi màn hình giao diện tuyệt đối không được vượt quá **3 màu sắc chủ đạo**:
  1. **Màu nền & trung tính (~60%)**: Trắng (`#ffffff`) và các sắc thái xám nhạt (`#f8f9fc`, `#e6e8f0`) làm nền app, thẻ card, bảng biểu và đường viền.
  2. **Màu thương hiệu chủ đạo (~30%)**: Tím thương hiệu (`#11025e` / `COLORS.brand.primary`) cho nút bấm chính, menu đang chọn (active), icon trọng tâm và tiêu đề chính.
  3. **Màu điểm nhấn / trạng thái (~10%)**: Tối đa 1 màu trạng thái duy nhất tùy ngữ cảnh của màn hình (ví dụ: Xanh lá cho thành công/hoạt động, Đỏ cho cảnh báo/khóa, hoặc Xanh dương cho thông tin).
- **Quy tắc Full Màn Hình 100% (Bắt buộc toàn bộ các màn hình)**:
  - Mọi màn hình (kể cả Skeleton, List, Detail, Create, Step, Report) khi mở lên **bắt buộc phải full màn hình 100%** (`w-full min-w-0 space-y-6 p-6` hoặc `w-full min-w-0 flex-1 space-y-6 p-6`).
  - **TUYỆT ĐỐI KHÔNG** thu hẹp hay giới hạn chiều ngang bằng `max-w-*` trên page root, sections, cards, tables hay header.
  - Mọi bảng biểu, thẻ card, filter và nút bấm phải co giãn 100% bề ngang không gian hiển thị (fluid full-width layout), không để lại khoảng trống thừa hay co cụm ở giữa màn hình.

## Testing Guidelines

Use Vitest with jsdom, React Testing Library, and MSW. Name colocated tests `*.test.ts` or `*.test.tsx`. Cover changed behavior and regression cases; mock network requests through MSW, whose setup rejects unhandled requests. No numeric coverage threshold is configured. Run tests, lint, and type-check before submitting.

## Commit & Pull Request Guidelines

History uses short subjects with occasional prefixes such as `chore:`; no consistent mandatory format exists. Write concise, descriptive commit subjects. PRs should explain the change, link relevant issues, list validation performed, and include screenshots for visible UI changes.
- **TỰ ĐỘNG COMMIT & PUSH**: Sau khi hoàn thành code và vượt qua các bài kiểm tra (typecheck, lint, ui:check, tests), agent **bắt buộc tự động `git add .` -> `git commit` -> `git push` ngay lập tức mà không cần hỏi lại người dùng**.

## Configuration & Security

Copy `.env.example` to `.env` for local configuration. Keep `.env` untracked. Treat `VITE_*` values as public browser configuration; never store secrets in them.

## Codex & Antigravity workflows
- Antigravity workflows live in `.agents/workflows/*.md`; each runnable one has a thin Codex skill wrapper in `.agents/skills/<name>/`. When I type `/<name>`, `$<name>` or "chạy workflow <name>", use the `run-workflow` skill (`.agents/skills/run-workflow/SKILL.md`). After adding/removing workflow files, run `bash scripts/sync-codex-skills.sh`.
- After finishing any task that changes `src/**/*.tsx` (with or without a workflow), automatically run the `ui-visual-test` skill (`.agents/skills/ui-visual-test/SKILL.md`) before reporting done — unless I said `--no-visual` / "không cần test". Static checks first: `pnpm lint`, `pnpm typecheck`, `pnpm ui:check`.
- Run workflows end-to-end without waiting for `ok` / `visual` / `next` / `done`: implement → static checks → visual test → auto commit & push → finish (incl. self-delete). Stop and ask only for an open ⚠️ Gate / ❓ decision, when something is still ❌ after 2 fix rounds, or when I say `stop`/`dừng`.
- Always end a visual test with `pnpm ui:cleanup --keep-server`; end the whole task with `pnpm ui:cleanup`.

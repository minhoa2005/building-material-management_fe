# AI Assistance Log

**Status:** Approved project baseline — 2026-11-09. Entries in this file are for FE work only; BE maintains its own log in `be/docs/ai-log.md`.

## When to log

Add an entry when AI makes a material contribution to code, tests, requirements/design analysis, business rules, security analysis, or project documentation. Routine lookup, brainstorming that is not used, and minor wording/formatting assistance do not require an entry.

## What to record

Use a concise, sanitized summary. Do not store a full conversation transcript. Never include Sensitive or Secret information; only Public or Internal information may be submitted to an AI tool.

Each entry records the date, work item, tool/model when known, prompt summary, result used, intervention label, human changes, affected files, and validation performed. The author records validation accurately, including checks not run and their reason.

Use one intervention label:

- **Adopted** — used the AI output with no material change.
- **Edited** — used it after limited changes.
- **Rewritten** — used it as a starting point but substantially changed it.
- **Rejected** — did not use the output.

## Entry template

```text
Date:
Work item / change:
Tool and model (if known):
Prompt summary (sanitized):
Result used:
Intervention: Adopted | Edited | Rewritten | Rejected
Human changes / reason for rejection:
Files affected:
Validation performed / not performed:
```

## Log entries

### 2026-11-10 — Replenishment Source Document Modal & Role-based Quick Select (UC-03–UC-05)

- **Work item:** Integrate source document selection modal (`ReplenishmentSourceSelectModal.tsx`) for Replenishment creation and draft editing (`ReplenishmentCreatePage.tsx`, `ReplenishmentDraftEditor.tsx`, `ReplenishmentProductTable.tsx`). Support fetching document options from backend endpoint `GET /api/replenishments/options/sources` (`type=stocktakes` or `type=saleorders`) via RTK Query (`getReplenishmentSourceOptions`). Enforce single-tab view based on user role (`warehouse` -> Stocktakes, `sales` -> Sales Orders) to avoid 403 authorization errors. Remove modal footer buttons and enable 1-click document selection with instant modal closing. Update product table source column: render dashed button with "+" icon when unlinked ("Nhu cầu khác (Thủ công)"), solid button displaying source document code (`sourceDocNo`) when linked with click-to-change, and red delete button (`danger`) to reset to manual need.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Check source document APIs (`GET /api/replenishments/options/sources?type=stocktakes` and `saleorders`); replace source dropdown in replenishment creation with a "+" button that opens a selection and search modal; filter only 1 tab according to user role; remove modal footer buttons and auto-select/close on item click; replace dashed button with solid button displaying document number and add red delete button to reset or click to switch document; update tests and logs.
- **Result used:** Created `ReplenishmentSourceSelectModal.tsx` and `ReplenishmentSourceSelectModal.test.tsx`; updated `replenishmentsApi.ts`, `ReplenishmentProductTable.tsx`, `ReplenishmentProductTable.test.tsx`, `ReplenishmentDraftEditor.tsx`, `ReplenishmentDraftEditor.test.tsx`, and `ReplenishmentCreatePage.test.tsx`.
- **Intervention:** Edited.
- **Human changes:** Directed single tab restriction based on user role, removal of footer buttons, instant 1-click select/close interaction, dashed-to-solid button toggle with document number display, and red delete button behavior.
- **Files affected:** `fe/src/features/replenishments/api/replenishmentsApi.ts`, `fe/src/features/replenishments/components/ReplenishmentSourceSelectModal.tsx`, `fe/src/features/replenishments/components/ReplenishmentSourceSelectModal.test.tsx`, `fe/src/features/replenishments/components/ReplenishmentProductTable.tsx`, `fe/src/features/replenishments/components/ReplenishmentProductTable.test.tsx`, `fe/src/features/replenishments/components/ReplenishmentDraftEditor.tsx`, `fe/src/features/replenishments/components/ReplenishmentDraftEditor.test.tsx`, `fe/src/features/replenishments/step/ReplenishmentCreatePage.test.tsx`, `fe/docs/rtm.md`, `fe/docs/ai-log.md`.
- **Validation:** Vitest replenishment feature suite (`npm --prefix fe test -- --run src/features/replenishments/`) passed 43/43 tests across 11 test files. TypeScript type check (`npm run typecheck`) and build passed with 0 errors.

### 2026-11-10 — Synchronize Replenishment API Payload & Dynamic UOM Select (UC-03–UC-05)

- **Work item:** Synchronize API payload for Replenishment creation and update flow (`ReplenishmentCreatePage.tsx`, `ReplenishmentDraftEditor.tsx`, `ReplenishmentProductTable.tsx`, `replenishmentTypes.ts`); replace hardcoded units (`['BOX', 'M2']`) with dynamic units populated from product options (`product.units`); make per-line `reasonNote` optional in frontend validation and payload generation adhering to backend changelog; safely strip empty optional fields (`lotId`, `note`, `reasonNote`) to prevent strict Zod validation errors.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Fix replenishment create page API payload and remove hardcoded input units.
- **Result used:** Updated `replenishmentTypes.ts`, `ReplenishmentDraftEditor.tsx`, `ReplenishmentProductTable.tsx`, and `ReplenishmentProductTable.test.tsx`.
- **Intervention:** Edited.
- **Human changes:** Directed payload adjustment and dynamic unit replacement.
- **Files affected:** `fe/src/features/replenishments/step/ReplenishmentCreatePage.tsx`, `fe/src/features/replenishments/components/ReplenishmentDraftEditor.tsx`, `fe/src/features/replenishments/components/ReplenishmentProductTable.tsx`, `fe/src/features/replenishments/components/ReplenishmentProductTable.test.tsx`, `fe/src/features/replenishments/replenishmentTypes.ts`, `fe/docs/ai-log.md`.
- **Validation:** TypeScript typecheck (`npm run typecheck`) passed with 0 errors. Full build (`npm run build`) succeeded in 1.30s. Vitest replenishments test suite passed 37/37 tests across 10 files.

### 2026-11-10 — Redesign Replenishment Request Creation UI & Interaction Refinement (UC-03–UC-05)

- **Work item:** Redesign UI for Replenishment Create screen (`ReplenishmentCreatePage.tsx`, `ReplenishmentDraftEditor.tsx`), split 2-column layout with white background, top-level product search with 300ms debounce and thumbnail/specs, auto-add to table on hover/click, double horizontal scrollbar (top & bottom synchronized) and vertical scroll, separate Lô/Quy cách column with "Chưa chỉ định lô (Mặc định)", removal of redundant table cell labels and descriptions, and top alignment.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Redesign UI for creating replenishment requests per user wireframe, search products with thumbnail and auto-add, double scrollbars on table, align top of both columns, remove duplicate cell labels, add default unassigned lot option, add 300ms debounce, and synchronize component usage with WMSD design standards.
- **Result used:** Created `ReplenishmentProductSearch.tsx`, `ReplenishmentProductTable.tsx`, `ReplenishmentSidebarInfo.tsx`, `ReplenishmentLotSelect.tsx`, `useDoubleScroll.ts`; updated `ReplenishmentDraftEditor.tsx`, `ReplenishmentCreatePage.tsx`, and `replenishmentTypes.ts`.
- **Intervention:** Edited.
- **Human changes:** User supplied wireframes, directed top alignment fix, requested removal of cell labels and descriptions, separate lot column, default unassigned lot terminology, and 300ms search debounce.
- **Files affected:** `fe/src/features/replenishments/step/ReplenishmentCreatePage.tsx`, `fe/src/features/replenishments/components/ReplenishmentDraftEditor.tsx`, `fe/src/features/replenishments/components/ReplenishmentProductSearch.tsx`, `fe/src/features/replenishments/components/ReplenishmentProductTable.tsx`, `fe/src/features/replenishments/components/ReplenishmentSidebarInfo.tsx`, `fe/src/features/replenishments/components/ReplenishmentLotSelect.tsx`, `fe/src/features/replenishments/components/useDoubleScroll.ts`, `fe/src/features/replenishments/replenishmentTypes.ts`, `fe/docs/rtm.md`, `fe/docs/ai-log.md`.
- **Validation:** Vitest test suites passed 14/14 tests (`ReplenishmentDraftEditor.test.tsx`, `ReplenishmentCreatePage.test.tsx`, `ReplenishmentProductSearch.test.tsx`, `ReplenishmentProductTable.test.tsx`, `useDoubleScroll.test.ts`).

### 2026-11-10 — Packaging Conversion Modal Fix & Product Detail Layout Refinement (UC-18, UC-22)

- **Work item:** Fix duplicated footer in `ProductConversionModal`, default `footer = null` in shared `Dialog.tsx`, make `verificationReference` optional in conversion modal (UC-22), and adjust Product Detail header by removing version badge and moving NSX down to replace area standard metric (UC-18).
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Fix double footer bug in conversion modal; analyze backend handling; make verification reference optional conforming to ERP industry practices; update Product Detail screen layout per user feedback.
- **Result used:** Updated `Dialog.tsx` with default `footer = null`, updated `ProductConversionModal.tsx`, `WarehousePolicyModal.tsx`, `ProductToggleStatusModal.tsx`, updated `ProductDetailPage.tsx` header metrics layout, and cleaned unused variable `sqmPerPiece`.
- **Intervention:** Edited.
- **Human changes:** User approved implementation plan, chose ERP Option A (optional verification reference), and directed header layout reorganizations (moving NSX and removing version badge).
- **Files affected:** `fe/src/shared/ui/Dialog.tsx`, `fe/src/features/products/detail/components/ProductConversionModal.tsx`, `fe/src/features/products/detail/components/WarehousePolicyModal.tsx`, `fe/src/features/products/list/components/ProductToggleStatusModal.tsx`, `fe/src/features/products/detail/ProductDetailPage.tsx`, `fe/docs/rtm.md`, `fe/docs/ai-log.md`.
- **Validation:** `npm run build --prefix fe` passed (tsc & vite build with 0 errors). Vitest test suites `productFilters.test.tsx`, `accountantAccess.test.tsx`, `salesAccess.test.tsx`, and `warehouseAccess.test.tsx` passed (19/19 tests passed).

### 2026-11-09 — Redesign Product Detail screen (UC-18)

- **Work item:** Redesign Product Detail screen (`ProductDetailPage.tsx`) referencing KiotViet and MISA (Operate mode), integrate 1:1 Media Gallery with thumbnail strip and lightbox preview, 1-click SKU copy, ERP technical specs grid, and scaled-up typography.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Redesign product detail page based on user wireframe and reference software like MISA and KiotViet (/impeccable /design-taste-frontend /plan); increase font sizes across all product detail information and data tables.
- **Result used:** Created `ProductImageGallery.tsx`, updated `ProductDetailPage.tsx` and `productsApi.ts`, exported component in `components/index.ts`, and updated walkthrough documentation.
- **Intervention:** Edited.
- **Human changes:** User approved implementation plan, requested layout alignment with hand-drawn wireframe, and requested scaled-up typography for comfortable readability.
- **Files affected:** `fe/src/features/products/detail/ProductDetailPage.tsx`, `fe/src/features/products/detail/components/ProductImageGallery.tsx`, `fe/src/features/products/detail/components/index.ts`, `fe/src/features/products/api/productsApi.ts`, `fe/docs/rtm.md`, `fe/docs/ai-log.md`.
- **Validation:** TypeScript typecheck (`npm run typecheck`) passed with 0 errors. Vitest test suites `accountantAccess.test.tsx` (2/2 passed), `salesAccess.test.tsx` (3/3 passed), and `warehouseAccess.test.tsx` (11/11 passed) all passed.

### 2026-11-09 — Governance documents and FE coverage gate

- **Work item:** Finalize the approved WMSD governance-document rules and add changed-line coverage CI.
- **Tool/model:** Codex AI (GPT-6 family; exact variant not surfaced).
- **Prompt summary:** Create paired governance documents, then apply the decisions made with the user; require 80% coverage on changed application-source lines using LCOV and diff-cover.
- **Result used:** Updated the FE governance documents and FE Vitest/CI setup for V8 LCOV and the PR coverage gate.
- **Intervention:** Edited.
- **Human changes:** The user chose the disclosure, data-handling, DoD, repository, RTM, quality-gate, test, and threat-model rules, including the 80% changed-line target.
- **Files affected:** `fe/docs/*.md` (excluding the deferred release checklist), `fe/package.json`, `fe/pnpm-lock.yaml`, `fe/vite.config.ts`, `fe/.github/workflows/ci.yml`, `fe/.gitignore`.
- **Validation:** `pnpm build` passed. A focused Vitest coverage run passed 7 tests and generated LCOV. The full suite ended with 390 passing and 8 failing tests in the already-modified `ProductCreatePage.test.tsx` and `SupplierReturnsPage.test.tsx`. The local diff-cover command was not run because Python is not installed on this workstation.

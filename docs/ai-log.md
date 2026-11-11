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

### 2026-11-11 — Purchase Order Single Expected Date Reschedule, Line Receiving Progress, and Inspection/Receipt Documents History (UC-08)

- **Work item:** Remove multi-trip delivery schedule (`items[].deliverySchedule`) and retired "NCC xác nhận" column from Purchase Order details. Add mutation `reschedulePurchaseOrderExpectedOn` calling `POST /api/purchase-orders/:id/expected-on` with ISO 8601 timezone offset date (`YYYY-MM-DDTHH:mm:ss+07:00`), `operationKey`, `expectedVersion`, and mandatory `reason` (1-2000 chars); add `RescheduleExpectedOnModal.tsx` handling 409 conflict, 400 and 403 errors; display "Đổi ngày dự kiến" button on header and info card for `OPEN` and `PARTIAL` POs for users with `purchase_order:update`. Add query `getPurchaseOrderReceivingSummary` calling `GET /api/purchase-orders/:id/receiving-summary`; implement `PurchaseOrderProgressTable.tsx` displaying 5-metric progress (Đã đặt / Đã nhập / Đang chờ nháp / Còn thiếu / Đã hủy); implement `PurchaseOrderDocumentsTable.tsx` rendering `documents` with Vietnamese status tags (`Bản nháp`, `Đã chốt kiểm`, `Đã nhập kho`, `Đã đảo sổ`, `Đã hủy`), expandable row line details mapped from `poLineId` to product snapshot, and 1-click inspection navigation to `ReceivingTripDetail`. Add Vietnamese label for `RESCHEDULE_PO_EXPECTED_ON` in `PurchaseOrderHistoryTab.tsx`.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Update ai-log and rtm for removing PO multi-delivery schedule, adding expected date reschedule command, 5-metric line progress table, and receiving documents history.
- **Result used:** Updated `fe/src/features/purchase-orders/api/purchaseOrdersApi.ts`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderDraftActions.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderHistoryTab.tsx`, `fe/src/features/purchase-orders/detail/components/receiving/ReceivingWorkspace.tsx`, `fe/src/features/purchase-orders/detail/components/index.ts`, created `RescheduleExpectedOnModal.tsx`, `PurchaseOrderProgressTable.tsx`, `PurchaseOrderDocumentsTable.tsx`, updated `PurchaseOrderDetailPage.test.tsx`, `ReceivingWorkspace.test.tsx`, `fe/docs/ai-log.md`, and `fe/docs/rtm.md`.
- **Intervention:** Adopted.
- **Human changes:** Directed UI wireframing, BE verification, ISO offset datetime compliance, removal of multi-trip schedules and legacy confirmation columns, and test coverage for reschedule and receiving summary.
- **Files affected:** `fe/src/features/purchase-orders/api/purchaseOrdersApi.ts`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.test.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderDraftActions.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderHistoryTab.tsx`, `fe/src/features/purchase-orders/detail/components/receiving/ReceivingWorkspace.tsx`, `fe/src/features/purchase-orders/detail/components/ReceivingWorkspace.test.tsx`, `fe/src/features/purchase-orders/detail/components/index.ts`, `fe/src/features/purchase-orders/detail/components/RescheduleExpectedOnModal.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderProgressTable.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderDocumentsTable.tsx`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Validation:** Vitest purchase orders suite passed (7 files, 62/62 passed) including `PurchaseOrderDetailPage.test.tsx` (8/8 passed) and `ReceivingWorkspace.test.tsx` (3/3 passed). TypeScript type-check passed with 0 errors (`tsc --noEmit`). ESLint passed with 0 errors on all modified/new files.

### 2026-11-11 — Replenishment Approval Line Mapping Fix & Purchase Order Detail Warehouse / Action Buttons Resolution (UC-06, UC-07, UC-08)

- **Work item:** Fix `TypeError: Cannot read properties of undefined (reading 'slice')` occurring upon approving replenishment requests: update `nativeReplenishmentMapping.ts` to map `lineId` and `approvedQtyBase` from either backend `itemDecisions` (fields `itemId` and `approvedQtyBase`) or `lines`; update `ReplenishmentDetailPage.tsx` approval history tab to safely resolve matching line numbers (`#${lineNo}`) with defensive string slice fallback. Resolve empty receiving warehouse ("Kho nhận") and missing draft management buttons ("Sửa PO nháp", "Xác nhận PO") on `PurchaseOrderDetailPage.tsx`: update `purchaseOrdersApi.ts` `nativeOrderHeader` to extract populated `warehouse` (`id`, `code`, `name`) and preserve `draftEdit`; update `PurchaseOrderDraftActions.tsx` to display "Xác nhận PO" (mở đơn) for accountant on draft orders with warehouse and supplier, and show "Sửa PO nháp" when `draftEdit` lines exist; update `PurchaseOrderDetailPage.tsx` to render warehouse name with code fallback.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Fix "Cannot read properties of undefined (reading 'slice')" after approving replenishment request; fix missing edit / open order buttons and blank receiving warehouse on purchase order detail page; update ai-log and rtm.
- **Result used:** Updated `fe/src/features/replenishments/api/nativeReplenishmentMapping.ts`, `fe/src/features/replenishments/api/nativeReplenishmentMapping.test.ts`, `fe/src/features/replenishments/detail/ReplenishmentDetailPage.tsx`, `fe/src/features/purchase-orders/api/purchaseOrdersApi.ts`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderDraftActions.tsx`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.test.tsx`, `fe/docs/rtm.md`, and `fe/docs/ai-log.md`.
- **Intervention:** Edited.
- **Human changes:** Directed fix for `undefined.slice` during replenishment approval rendering, warehouse mapping in purchase order APIs, and restoration of accountant draft editing and confirmation (opening) actions.
- **Files affected:** `fe/src/features/replenishments/api/nativeReplenishmentMapping.ts`, `fe/src/features/replenishments/api/nativeReplenishmentMapping.test.ts`, `fe/src/features/replenishments/detail/ReplenishmentDetailPage.tsx`, `fe/src/features/purchase-orders/api/purchaseOrdersApi.ts`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderDraftActions.tsx`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.test.tsx`, `fe/docs/rtm.md`, `fe/docs/ai-log.md`.
- **Validation:** Vitest test suites passed: Replenishment feature suite (11 files, 48/48 passed), Purchase Order feature suite (7 files, 58/58 passed).

### 2026-11-11 — Replenishment Detail Page Audit, Warehouse/User Mapping, Product SKU, and Evaluation Snapshot Refinement (UC-01, UC-02)

- **Work item:** Audit all fields on `replenishment/:id` compared to backend API response. Fix "Kho Tiếp Nhận" displaying MongoDB ObjectId instead of warehouse name and code (`Warehouse.name (code)`) by leveraging populated backend warehouse and fallback lookup from `useGetReplenishmentOptionsQuery`. Fix "Người lập phiếu" showing "Hệ thống" by mapping populated `createdByUser` and `submittedByUser` full names. Fix product SKU displaying `N/A` in table and modal by extracting `productSkuSnapshot`, `productNameSnapshot`, and `productImageUrl` via backend `Product` enrichment and fallback `productLookupMap`. Enhance `ReplenishmentSourceModal.tsx`: add product thumbnail image in top banner, format system evaluation metrics with base units, show `0` instead of `-` when `suggestedQtyBase` was evaluated to 0, display `Chưa thiết lập` for unconfigured stock thresholds, display linked source document numbers (`documentNo`) from populated `SalesOrder`/`Stocktake` instead of raw ObjectIds, and show clear fallback notice for manual lines lacking evaluation snapshots.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Audit all fields on replenishment/:id; fix warehouse showing mongodb ID; fix creator showing system; fix product SKU showing N/A and system snapshot in line detail modal; update ai-log and rtm.
- **Result used:** Updated `fe/src/features/replenishments/replenishmentTypes.ts`, `fe/src/features/replenishments/api/nativeReplenishmentMapping.ts`, `fe/src/features/replenishments/detail/ReplenishmentDetailPage.tsx`, `fe/src/features/replenishments/components/ReplenishmentSourceModal.tsx`, `fe/docs/rtm.md`, and `fe/docs/ai-log.md`.
- **Intervention:** Edited.
- **Human changes:** Directed full audit of replenishment detail page, resolution of raw MongoDB IDs in warehouse and linked document references, resolution of creator attribution, display of product SKU and thumbnail, and refinement of system snapshot metrics.
- **Files affected:** `fe/src/features/replenishments/replenishmentTypes.ts`, `fe/src/features/replenishments/api/nativeReplenishmentMapping.ts`, `fe/src/features/replenishments/detail/ReplenishmentDetailPage.tsx`, `fe/src/features/replenishments/components/ReplenishmentSourceModal.tsx`, `fe/docs/rtm.md`, `fe/docs/ai-log.md`.
- **Validation:** Vitest replenishment suite (`npx vitest run src/features/replenishments`) passed 47/47 tests across 11 test files, including `ReplenishmentDetailPage.test.tsx` (12/12 passed) and `nativeReplenishmentMapping.test.ts`. TypeScript type check passed with 0 errors.

### 2026-11-10 — Automated Source Evaluation & Save/Submit Warning Modal (UC-03–UC-05)

- **Work item:** Remove manual "Kiểm tra nguồn và yêu cầu đang mở" button and intermediate review alert ("Xác nhận đã xem") from `ReplenishmentSidebarInfo.tsx` and `ReplenishmentDraftEditor.tsx`. Implement automatic background evaluation calling `evaluateReplenishment` with 350ms debounce whenever required fields are satisfied (`warehouseId`, `neededOn`, and all lines have a selected `productId`). Remove cluttered warning sub-rows under products in `ReplenishmentProductTable.tsx`. Add unified confirmation modal (`Dialog`) triggered upon submitting ("Gửi duyệt ngay") or saving ("Lưu nháp" / "Lưu thay đổi") if any line has previous open requests (`relatedRequests > 0`, `pendingRequestCoverageQtyBase > 0`, `warningRequired`) or available stock (`availableQtyBase > 0`, `incomingCoverageQtyBase > 0`, `otherWarehouseAvailableQtyBase > 0`, `OPTIONS_AVAILABLE` or `COVERED`). Embed independent need confirmation checkbox and reason textarea directly inside the warning modal for items with `warningRequired`.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Remove the manual check button and review alert in ReplenishmentCreatePage; auto-trigger evaluation API when required fields are present; show confirmation dialog on submit if open requests or available stock exist; then update to remove warnings under product table rows and show warnings on a modal when user submits or saves; update ai-log and rtm.
- **Result used:** Updated `ReplenishmentSidebarInfo.tsx`, `ReplenishmentDraftEditor.tsx`, `ReplenishmentProductTable.tsx`, `ReplenishmentDraftEditor.test.tsx`, `fe/docs/rtm.md`, and `fe/docs/ai-log.md`.
- **Intervention:** Edited.
- **Human changes:** Directed removal of manual check button and review alert, automatic evaluation on data completion, removal of in-table warning sub-rows, and modal-based warning display and independent need reason confirmation for both submit and save actions.
- **Files affected:** `fe/src/features/replenishments/components/ReplenishmentSidebarInfo.tsx`, `fe/src/features/replenishments/components/ReplenishmentDraftEditor.tsx`, `fe/src/features/replenishments/components/ReplenishmentProductTable.tsx`, `fe/src/features/replenishments/components/ReplenishmentDraftEditor.test.tsx`, `fe/docs/rtm.md`, `fe/docs/ai-log.md`.
- **Validation:** Vitest replenishment suite (`npm test src/features/replenishments/`) passed 47/47 tests across 11 test files. TypeScript type check (`npm run typecheck`) passed with 0 errors.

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

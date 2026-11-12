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

### 2026-11-13 — UI Refinements (PO Detail Tabs, Inspections, Receipts & Putaway Containers) and Putaway Task Resolution (UC-08, UC-14, UC-15, UC-37, UC-45, UC-46)

- **Work item:** Refine inbound workspace UI and resolve the "Data not found" ("Không tìm thấy dữ liệu") error on `/putaway-tasks/:id`:
  - **PO Detail Tabs (`/purchase-orders/:id`)**: Switched `Tabs` import from `@shared/components/Tabs` to `@shared/ui` (`Ant Design Tabs`) and removed `border-0! p-0!` in `fe/src/shared/components/Tabs.tsx` to restore tab bottom borders and padding for documents and progress tabs.
  - **Inspections List (`/inspections`)**: Replaced `Radio.Group` filter buttons with underline-active `Tabs` (`ALL`, `DRAFT`, `CONFIRMED`, `CANCELLED`) matching the design reference; separated search input and total record counter into individual rows; configured fixed column widths and proper spacing (`documentNo: 170`, `po: 140`, `arrivedAt: 160`, `deliverer: 160`, `deliveryReference: 140`, `workflowStatus: 130`, `gr: 140`, `action: 100`).
  - **Inspection Form (`/inspections/create`, `/inspections/:id`)**: Removed white background, top border, and shadow from sticky footer action buttons bar (`bg-white/95`, `border-t`, `shadow-md`); increased font size to `text-sm` and unmuted labels (`text-slate-700 font-medium`) in the status tracking card ("Theo dõi tình trạng").
  - **Table Container Wrapping (`/receipts`, `/putaway-tasks`)**: Wrapped table and pagination components on `/receipts` and `/putaway-tasks` (both queue and task list tables) in a rounded white container card (`rounded-lg border border-slate-200 bg-white p-4 space-y-4`) consistent with other application pages.
  - **Putaway Task Detail (`/putaway-tasks/:id`)**: Resolved "Không tìm thấy dữ liệu" toast error by skipping `useGetPutawayContextQuery` in view mode (`skip: !isCreateMode || !targetReceiptId`); used `useGetWarehouseLocationsQuery` for shelf code mapping in view mode; read task defensively from `taskQuery.data?.data ?? taskQuery.currentData?.data`.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Fix PO detail tab UI; fix /inspections spacing and change button group to underline tabs; remove white background from /inspections/create action buttons and enlarge/unmute status tracking labels; add white container to /receipts and /putaway-tasks tables; fix "Không tìm thấy dữ liệu" error on /putaway-tasks/:id; update ai-log and rtm.
- **Result used:** Updated `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/shared/components/Tabs.tsx`, `fe/src/features/inspections/list/InspectionsListPage.tsx`, `fe/src/features/inspections/detail/InspectionFormPage.tsx`, `fe/src/features/receipts/list/ReceiptsListPage.tsx`, `fe/src/features/putaway-tasks/list/PutawayTasksListPage.tsx`, `fe/src/features/putaway-tasks/detail/PutawayTaskDetailPage.tsx`, `fe/docs/ai-log.md`, and `fe/docs/rtm.md`.
- **Intervention:** Adopted.
- **Human changes:** Directed specific UI styling (underline tabs, white container card wrapping, unmuting labels, removing button bar background) and reported 404 issue on putaway task detail view.
- **Files affected:** `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/shared/components/Tabs.tsx`, `fe/src/features/inspections/list/InspectionsListPage.tsx`, `fe/src/features/inspections/detail/InspectionFormPage.tsx`, `fe/src/features/receipts/list/ReceiptsListPage.tsx`, `fe/src/features/putaway-tasks/list/PutawayTasksListPage.tsx`, `fe/src/features/putaway-tasks/detail/PutawayTaskDetailPage.tsx`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Validation:** All relevant Vitest test suites passed: `PurchaseOrderDetailPage.test.tsx` (8/8 passed), `InspectionFormPage.test.tsx` (3/3 passed), `ReceiptsListPage.test.tsx` (2/2 passed), `PutawayTasksListPage.test.tsx` (2/2 passed), `PutawayTaskDetailPage.test.tsx` (3/3 passed) — total 18/18 tests passed. TypeScript type check passed with 0 errors (`tsc --noEmit`).

### 2026-11-12 - Unit metadata in product and replenishment forms

- **Work item and prompt:** Align frontend unit handling with the Vietnamese seed catalogue.
- **Tool and intervention:** Codex, adopted. No human edits during verification.
- **Result:** Product and replenishment forms use `isCarton` from the API. Product unit choices display the name once when it matches the code. Receiving uses Thùng as its default packaging label.
- **Validation:** `pnpm build` passed. `ProductCreatePage.test.tsx` covers the Vietnamese unit code and rejection of a fractional carton factor.

### 2026-11-12 - Missing units in product conversion history

- **Work item and prompt:** Fix the `_id` error on Product Detail.
- **Tool and intervention:** Codex, adopted. No human edits during verification.
- **Result:** The products API type accepts a null UOM. `ProductDetailPage.tsx` identifies the missing unit and renders the historical conversion.
- **Validation:** Both focused Product Detail cases in `warehouseAccess.test.tsx` passed, including history with a null UOM.

### 2026-11-12 — Inbound workflows on the native API

- **Work item:** Connect inspection, goods receipt, custody and put-away pages to live backend contracts.
- **Tool/model:** Codex AI, GPT-6 family.
- **Prompt summary:** Implement the approved inbound plan and use the supplied MISA form examples for source receipts.
- **Result used:** Added DTO adapters, a unified list for five receipt kinds, and separate inspection, custody and put-away pages. The PO links to the resulting documents. Customer returns, failed deliveries and transfers open the shared source receipt form. `OTHER` receipts support draft edits and approval before posting.
- **Intervention:** Adopted.
- **Human changes:** User requested the current FE branch with the main merge deferred.
- **Files affected:** `src/features/inspections`, `src/features/custody`, `src/features/putaway-tasks`, `src/features/receipts`, linked source modules, app routes and tests.
- **Validation:** The production build and all 49 focused tests passed. The local browser run covered all five receipt kinds, the PO links, list filters, custody placement and put-away confirmation. It used simulated evidence storage. The full FE run passed 418 tests. The seven product-create failures reproduced on the original checkout. Whole-repository lint reports 46 errors in files outside this change. See the [FE RTM](rtm.md).

### 2026-11-12 — Separation of Warehouse Inbound Lifecycle from PO Details into 3 Dedicated Workspaces, 5-Kind Receipts, Standalone Putaway Tasks, and Custody Resolution (UC-08, UC-14, UC-15, UC-16, UC-37, UC-45, UC-46)

- **Work item:** Separate warehouse intake and putaway execution out of Purchase Order Details (`/purchase-orders/:id`) into three dedicated operational pages plus a custody resolution module, per approved UX/UI architectural plan adhering to `/impeccable` and `/design-taste-frontend`:
  - **PO Detail Page (`/purchase-orders/:id`)**: Remove embedded `ReceivingWorkspace` and `ReceivingTripDetail`. Add primary header action `[+ Tiếp nhận hàng]` (linking to `/inspections/create?poId=:id` for receivable orders). Reorganize content into 3 clear tabs: `Tiến độ mặt hàng` (`PurchaseOrderProgressTable`), `Chứng từ liên kết` (`PurchaseOrderDocumentsTable` with direct cross-navigation to inspections and receipts), and `Lịch sử nhận & kiểm` (`PurchaseOrderReceivingHistoryTab` displaying read-only history of arrival/inspection trips).
  - **Trang 1: Tiếp nhận & kiểm hàng (`/inspections`, `/inspections/create`, `/inspections/:id`)**: Implement combined `GoodsArrival` and `GoodsInspection` workspace. Automatically prefill PO info and outstanding receivable lines (`outstandingQtyBase > 0`). Replace nested accordions with direct Editable Grid (`InspectionLinesGrid.tsx`) with right-aligned tabular-numeric inputs. Select receiving location directly per accepted line, eliminating the intermediate modal dialog. Support `[✂ Tách lô]` to split lines into accepted and custody portions, smart quality/decision defaults, `[💾 Lưu nháp]`, and `[✓ Chốt kiểm]`. Once confirmed, render primary forward CTA `[→ Mở phiếu nhập mua]` and conditional `[→ Xử lý hàng tạm giữ]`.
  - **Phân hệ Hàng tạm giữ (`/custody-receipts`, `/custody-receipts/:id`)**: Implement Option A (dedicated custody management with 3-step progress stepper). Step 1: Record handover and assign quarantine/custody locations (`postCustodyReceipt`). Step 2: Accountant / warehouse manager records resolution decision (`ACCEPT` or `RETURN`) with required reason and agreement evidence. Step 3: Automatically generate `PurchaseReceipt` in DRAFT for accepted items or post `CustodyRelease` for vendor returns.
  - **Trang 2: Phiếu nhập kho 5 loại (`/receipts`, `/receipts/create`, `/receipts/:id`)**: Support all 5 `GoodsReceipt` discriminators (`PURCHASE`, `CUSTOMER_RETURN`, `FAILED_DELIVERY`, `TRANSFER`, `OTHER`). In `ReceiptsListPage.tsx`, add top process bar, kind filter dropdown, and split button `[+ Tạo phiếu ⌄]`. In `ReceiptCreatePage.tsx`, place the 5-kind dropdown directly adjacent to the page title, dynamically adapting form fields and line columns to the selected discriminator. In `ReceiptDetailPage.tsx`, support one-click `[✓ Ghi tồn]` (`POST`) and subsequent primary forward action `[→ Lập lệnh cất hàng]`.
  - **Trang 3: Lệnh cất hàng (`/putaway-tasks`, `/putaway-tasks/create`, `/putaway-tasks/:id`)**: Implement dedicated Putaway workspace for `TransferOrder` (kind `PUTAWAY`). Display queue of receipts awaiting putaway (`AWAITING_PUTAWAY`) with quick-creation links. In detail/execution view, render Source (`RECEIVING`) to Destination (`STORAGE`), needed vs. placed quantities, actual quantity input with `[⚡ Điền đủ SL còn lại]`, `[✕ Hủy phần dư]`, and `[✓ Xác nhận đã cất]`.
  - **Process Sub-bar & UX Standardization**: Create reusable `InboundProcessBar.tsx` across all inbound pages. Standardize Vietnamese warehousing terminology (eliminating all `"Tiếng Việt (English)"` artifacts such as `Nhập mua sở hữu (ACCEPT)`, `Kho custody`, `Putaway Task`) and streamline action buttons into concise `Icon + Text` formats.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Update ai-log and rtm for separating receiving, inspection, receipt, putaway, and custody modules from PO detail into 3 dedicated pages with 5-type receipts and process navigation.
- **Result used:** Created `InboundProcessBar.tsx`, `PurchaseOrderReceivingHistoryTab.tsx`, `inspectionsApi.ts`, `InspectionLinesGrid.tsx`, `InspectionFormPage.tsx`, `InspectionsListPage.tsx`, `custodyApi.ts`, `CustodyDetailPage.tsx`, `CustodyListPage.tsx`, `receiptsApi.ts`, `ReceiptCreatePage.tsx`, `putawayApi.ts`, `PutawayTaskDetailPage.tsx`, `PutawayTasksListPage.tsx`; updated `PurchaseOrderDetailPage.tsx`, `PurchaseOrderDocumentsTable.tsx`, `ReceiptsListPage.tsx`, `ReceiptDetailPage.tsx`, `routes.config.ts`, `MainLayout.tsx`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Intervention:** Adopted.
- **Human changes:** Directed architecture separation into 3 pages + Option A for custody, removal of intermediate destination modal on inspection grid, header dropdown choosing 5 receipt kinds, and warehouse terminology standardization.
- **Files affected:** `fe/src/shared/components/InboundProcessBar.tsx`, `fe/src/shared/components/index.ts`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderDocumentsTable.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderReceivingHistoryTab.tsx`, `fe/src/features/inspections/api/inspectionsApi.ts`, `fe/src/features/inspections/components/InspectionLinesGrid.tsx`, `fe/src/features/inspections/detail/InspectionFormPage.tsx`, `fe/src/features/inspections/list/InspectionsListPage.tsx`, `fe/src/features/custody/api/custodyApi.ts`, `fe/src/features/custody/detail/CustodyDetailPage.tsx`, `fe/src/features/custody/list/CustodyListPage.tsx`, `fe/src/features/receipts/api/receiptsApi.ts`, `fe/src/features/receipts/create/ReceiptCreatePage.tsx`, `fe/src/features/receipts/detail/ReceiptDetailPage.tsx`, `fe/src/features/receipts/list/ReceiptsListPage.tsx`, `fe/src/features/putaway-tasks/api/putawayApi.ts`, `fe/src/features/putaway-tasks/detail/PutawayTaskDetailPage.tsx`, `fe/src/features/putaway-tasks/list/PutawayTasksListPage.tsx`, `fe/src/app/routes.config.ts`, `fe/src/app/MainLayout.tsx`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Validation:** Production build passed completely (`tsc --noEmit && vite build`). Vitest test suites passed: `ReceiptsListPage.test.tsx` (2/2 passed) and `ReceiptDetailPage.test.tsx` (10/10 passed).

### 2026-11-12 — Goods Receipt Detail (/receipts/:id) Redesign, Action Header Consolidation, Putaway Workspace Modularization, and Tabbed Layout (UC-15, UC-37, UC-45)

- **Work item:** Redesign goods receipt detail page (`/receipts/:id`) per approved plan without altering APIs, permissions, data, or business logic.
  - PageHeader: Display document number with status tag (`getReceiptStatusTag`), breadcrumb linking back to `/receipts`, and consolidated state-aware extra actions (`Xác nhận nhập kho` for DRAFT, `Lập phiếu xếp kệ` for POSTED, `Mở đơn mua`, and `⋯` `ActionDropdown` for `Làm mới`, `Hủy phiếu`, `Đảo phiếu`).
  - Extract receipt action mutation and state logic into dedicated `useReceiptActions` hook.
  - Relocate draft cancellation from fixed page inputs to a confirmation `Modal` with mandatory reason validation.
  - Replace 4-card grid with `Descriptions` component displaying linked PO (link to `/purchase-orders/:id`), formatted arrival datetime (`formatDate`), deliverer name, contact, and delivery reference; remove technical version and redundant line count.
  - Consolidate all alerts into a single notification area directly below metadata in priority order (`uncertain` outcome retry -> operation error -> PO fetch error -> `CANCELLED` / `REVERSED` status notice).
  - Harmonize color palette with design tokens (`text-text-main`, `text-text-secondary`, `text-text-muted`, `border-border-divider`, `bg-bg-card`); merge quantity columns into a single column (`qtyBase` bold, `enteredQty` subline if different, plus UOM snapshot).
  - Modularize `ReceiptPutawayWorkspace.tsx` into `useReceiptPutaway` hook, `PutawayProgressTable`, `PutawayCreateForm`, and `PutawayTaskWorkspace` while preserving identical props, layout, and behavior when embedded in PO receiving flow (`TripReceiptTab` and `ReceivingTripDetail`).
  - Implement tabbed layout for POSTED receipts with `putaway_task:read`: single unified items table with putaway progress + master-detail tasks workspace; synchronized via `?tab=items|tasks`; putaway task creation in 720px responsive `Drawer` (auto-closing, switching to tasks tab, and selecting newly created task).
  - Update `ReceiptDetailPage.test.tsx` with 9 passing tests (covering breadcrumb navigation, menu actions, drawer putaway task creation, single-click confirmation, cancellation modal validation, single line table with 2 tabs, query string tab sync, lack of putaway permissions, and single CANCELLED alert).
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Implement redesign plan for `/receipts/:id`: header & actions, cancellation modal, metadata & alerts, token colors, putaway modularization, tabbed layout, and test suite updates; log into ai-log and rtm.
- **Result used:** Created `useReceiptActions.ts`, `utils.ts`, `useReceiptPutaway.ts`, `putawayTypes.tsx`, `PutawayProgressTable.tsx`, `PutawayCreateForm.tsx`, `PutawayTaskWorkspace.tsx`; updated `ReceiptDetailPage.tsx`, `PurchaseReceiptReview.tsx`, `ReceiptPutawayWorkspace.tsx`, `ActionDropdown.tsx`, `ReceiptDetailPage.test.tsx`, `be/git_doc/change_logs.md`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Intervention:** Adopted.
- **Human changes:** Directed UI wireframing and step-by-step modularization plan.
- **Files affected:** `fe/src/features/receipts/detail/ReceiptDetailPage.tsx`, `fe/src/features/receipts/detail/PurchaseReceiptReview.tsx`, `fe/src/features/receipts/detail/hooks/useReceiptActions.ts`, `fe/src/features/receipts/detail/utils.ts`, `fe/src/features/receipts/components/ReceiptPutawayWorkspace.tsx`, `fe/src/features/receipts/components/hooks/useReceiptPutaway.ts`, `fe/src/features/receipts/components/putawayTypes.tsx`, `fe/src/features/receipts/components/PutawayProgressTable.tsx`, `fe/src/features/receipts/components/PutawayCreateForm.tsx`, `fe/src/features/receipts/components/PutawayTaskWorkspace.tsx`, `fe/src/shared/ui/ActionDropdown.tsx`, `fe/src/features/receipts/detail/ReceiptDetailPage.test.tsx`, `be/git_doc/change_logs.md`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Validation:** Vitest test suites passed: `ReceiptDetailPage.test.tsx` (9/9 passed), `ReceivingStepperTabs.test.tsx` (7/7 passed), `ReceivingWorkspace.test.tsx` (3/3 passed), `ReceiptsListPage.test.tsx` (2/2 passed) - total 21/21 passed. TypeScript type-check passed with 0 errors (`tsc --noEmit`). ESLint passed with 0 errors on modified/new files.

### 2026-11-12 — Goods Receipt Single-Click Confirmation, Packaging Payload Auto-Resolution, and Action Layout Modernization (UC-15, UC-37, UC-45)

- **Work item:** Streamline purchase receipt confirmation from 2-click review toggle ("Xem lại trước ghi nhận" -> "Xác nhận ghi nhận nhập kho") to 1-click direct confirmation ("Xác nhận nhập kho") in `PurchaseReceiptReview.tsx`. Implement `buildDefaultReceiptPackaging(receipt)` in `receivingApi.ts` to automatically supply required `packaging` payload with calculated `measuredVolumeMm3` when confirming goods with opened/damaged condition. Redesign layout in `ReceiptDetailPage.tsx`: remove action buttons from `PageHeader.extra`, move below header into dedicated action row with left-aligned "Quay lại" (`<ArrowLeftOutlined />`) and right-aligned "Làm mới" (`<ReloadOutlined />`). In `PurchaseReceiptReview.tsx`, move "Mở đơn mua" (`<FileTextOutlined />`) to bottom action row beside "Xác nhận nhập kho" (`<CheckOutlined />`), push confirm button row to right (`justify-end`), and replace verbose text labels with icon + concise text across all actions.
- **Tool/model:** Antigravity AI (Gemini 3.8 Flash High).
- **Prompt summary:** Fix goods receipt confirmation error "Nhập quy cách và thể tích thực đo cho phần hàng mở/lẻ"; reduce confirmation clicks from 2 to 1; update UI layout (move top buttons below header, left-align back button, right-align refresh button, move open PO button to bottom with confirm button, right-align confirm button, use icon + concise text); fix putaway task creation error "Unrecognized key: expectedPlacementVersion"; update ai-log and rtm.
- **Result used:** Updated `fe/src/features/purchase-orders/api/receivingApi.ts`, `fe/src/features/receipts/detail/ReceiptDetailPage.tsx`, `fe/src/features/receipts/detail/PurchaseReceiptReview.tsx`, `fe/src/features/purchase-orders/detail/components/receiving/tabs/TripReceiptTab.tsx`, `fe/src/features/receipts/detail/ReceiptDetailPage.test.tsx`, `fe/docs/ai-log.md`, and `fe/docs/rtm.md`.
- **Intervention:** Adopted.
- **Human changes:** Directed single-click confirmation, button rearrangement (sub-header navigation bar and bottom-right execution bar), and icon + text button styling.
- **Files affected:** `fe/src/features/purchase-orders/api/receivingApi.ts`, `fe/src/features/receipts/detail/ReceiptDetailPage.tsx`, `fe/src/features/receipts/detail/PurchaseReceiptReview.tsx`, `fe/src/features/purchase-orders/detail/components/receiving/tabs/TripReceiptTab.tsx`, `fe/src/features/receipts/detail/ReceiptDetailPage.test.tsx`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Validation:** Vitest test suites passed: `ReceiptDetailPage.test.tsx` (5/5 passed), `ReceivingStepperTabs.test.tsx` (7/7 passed). TypeScript type-check passed (`tsc --noEmit`).

### 2026-11-11 — Purchase Order Single Expected Date Reschedule, Line Receiving Progress, and Inspection/Receipt Documents History (UC-08)

- **Work item:** Remove multi-trip delivery schedule `items[].deliverySchedule` and retired supplier confirmation column from Purchase Order details. Add mutation `reschedulePurchaseOrderExpectedOn` calling `POST /api/purchase-orders/:id/expected-on` with ISO 8601 timezone offset date, `operationKey`, `expectedVersion`, and mandatory reason; add `RescheduleExpectedOnModal.tsx` handling 409 conflict, 400, and 403 errors; display "Đổi ngày dự kiến" button on header and info card for `OPEN` and `PARTIAL` POs for users with `purchase_order:update`. Add query `getPurchaseOrderReceivingSummary` calling `GET /api/purchase-orders/:id/receiving-summary`; implement `PurchaseOrderProgressTable.tsx` displaying 5 line metrics: Đã đặt, Đã nhập, Nháp, Còn thiếu, Đã hủy; implement `PurchaseOrderDocumentsTable.tsx` rendering `documents` with Vietnamese status tags including Bản nháp, Đã chốt kiểm, Đã nhập kho, Đã đảo sổ, Đã hủy, expandable row line details mapped from `poLineId` to product snapshot, and direct inspection navigation to `ReceivingTripDetail`. Add Vietnamese label for `RESCHEDULE_PO_EXPECTED_ON` in `PurchaseOrderHistoryTab.tsx`.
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

## 2026-11-12 — Trung workflow component and layout alignment

- Tool: Codex. Prompt: align Trung's screens with minhtd's component and layout conventions.
- Result: split the routed workflow list/detail containers from the route exports; extract filter fields and supporting document tabs. Reuse shared search, advanced drawer, table and tabs. Add status navigation with server search/pagination, active filter removal, consistent card spacing and phone header actions across defects, CR, FD and SR.
- Intervention: Adopted; branch publication and merge requested by the user.
- Files: src/features/return-workflows/{pages.tsx,list/,detail/,pages.test.tsx,demo-flows.test.tsx,usability.test.tsx}.
- Validation: 26 workflow tests pass; changed-file ESLint passes; Vite bundle succeeds; manual detector reports no findings. Browser checked real local Warehouse list filtering, detail history and filter drawer at 1440px/390px; phone document width equals viewport. Unauthorized actions covered by component tests, not a second browser login.
- Limits: full lint reports 51 existing errors/12 warnings; typecheck reports two errors in unchanged purchase-orders/api/receivingMappers.test.ts (lines 59/81). ui:check/ui:cleanup cannot run because bash and their scripts are absent; referenced ui-visual-test skill is absent. Browser verification used the available CUA tooling. No stock-posting rehearsal in this visual pass.

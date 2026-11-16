# Requirements Traceability Matrix

**Status:** Approved structure — initial evidence mapping pending.

## Scope and source

One row per ACTIVE UC in the approved WMSD Report 3 catalogue (UC-01–UC-132). Requirement IDs, titles, feature groups, and source status come from `be/git_doc/docs/01_bao_cao/WMSD_Report3_Fix.docx.txt`; do not create replacement IDs. The BE catalogue is the source for shared requirement identity.

This matrix records FE implementation and test evidence. Blank or `TBD` fields indicate that assessment is pending.

## Status values

- **Requirement state:** copied from the approved catalogue (currently ACTIVE for these rows).
- **Implementation:** Not started / In progress / Implemented.
- **Verification:** Not tested / Partial / Passed / Blocked.
- `TBD` is a temporary assessment marker, not a completion status. Replace it with an evidence-based status when the row is assessed.

## Matrix

| UC | Requirement | Feature | Requirement state | Implementation | Verification | FE test evidence | Gap / decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UC-01 | View replenishment request list | FE-01 | ACTIVE | Implemented | Passed | `ReplenishmentsListPage.test.tsx` | ReplenishmentsListPage renders transparent filter toolbar on left (search by documentNo, date filters) and action buttons (`Làm mới`, `Tạo yêu cầu`) on right below `PageHeader` with standardized `space-y-6` spacing, status tabs, and data table displaying populated warehouse name/code, requester, creation date, and requested product lines. Review drawer displays replenishment summary and lines. |
| UC-02 | View replenishment request details | FE-01 | ACTIVE | Implemented | Passed | `ReplenishmentDetailPage.test.tsx`, `nativeReplenishmentMapping.test.ts` | ReplenishmentDetailPage renders header details (`documentNo`, version, status, neededOn) + status ribbon above sub-header action bar (`Quay lại danh sách` `variant="outline"` on left; `Làm mới` and operational actions on right), populated warehouse name and code, creator full name, requested items with product SKU, thumbnail, name, converted base quantity, and real-time stock. ReplenishmentSourceModal renders product banner with thumbnail and SKU, source trigger type, linked source document code (documentNo), and 9 system evaluation metrics with base units and clean fallback for manual lines. 2026-11-14: the detail mapper carries `areaMm2` of the entered unit and `wholeBaseUnits` of the product for rounding. |
| UC-03 | Create Replenishment Draft | FE-01 | ACTIVE | Implemented | Passed | `ReplenishmentCreatePage.test.tsx`, `ReplenishmentDraftEditor.test.tsx`, `ReplenishmentProductSearch.test.tsx`, `ReplenishmentProductTable.test.tsx`, `ReplenishmentSourceSelectModal.test.tsx`, `useDoubleScroll.test.ts`, `replenishmentDecimal.test.ts` | `ReplenishmentCreatePage` uses `PageContainer` (`space-y-6 p-6`) with `Quay lại` (`variant="outline"`) on left below `PageHeader`. Redesigned creation UI: Split 2-column layout (white cards, top-aligned), product search with 300ms debounce, thumbnail and auto-add on hover/click, dedicated table with Double Scrollbar (top & bottom overflow-x), separate Lô/Quy cách column with default unassigned lot, and clean top alignment with sidebar request info. Source document selection modal with role-based single tab (warehouse -> Stocktakes, sales -> Sales Orders), instant 1-click select without modal footer, dashed/solid button state toggle displaying doc code, and 1-click red delete button to reset to manual need. Automated background source evaluation without manual check button; removed in-table warning sub-rows; unified warning confirmation modal for saving and submission when open requests or available stock exist. 2026-11-14: the options carry `areaMm2` and `wholeBaseUnits`; the "≈ N Viên" hint shows the rounded piece count for an area unit (100 m² of 600×600 shows 278). |
| UC-04 | Update Replenishment Draft or Returned Request | FE-01 | ACTIVE | Implemented | Passed | `ReplenishmentDraftEditor.test.tsx`, `ReplenishmentProductTable.test.tsx`, `ReplenishmentSourceSelectModal.test.tsx` | Supported editing draft or returned request with Saigon timezone preservation, conflict evaluation (409 acknowledgment), uncertain outcome retry, lot selection, and source document switching or clearing. Automated background source evaluation and warning confirmation modal with in-modal independent need confirmation on save. 2026-11-14: same hint and options as UC-03 when editing a draft. |
| UC-05 | Submit Replenishment Request | FE-01 | ACTIVE | Implemented | Passed | `ReplenishmentCreatePage.test.tsx`, `ReplenishmentDraftEditor.test.tsx`, `ReplenishmentSourceSelectModal.test.tsx` | Direct submission and draft submission with validation, evaluation key attachment, source document mapping (sourceType, sourceDocId, sourceDocNo), and independent need reason handling. Automated source evaluation and unified warning confirmation modal displaying open requests and available stock prior to submission. |
| UC-06 | Approve or reject replenishment request | FE-01 | ACTIVE | Implemented | Passed | `ReplenishmentDetailPage.test.tsx`, `nativeReplenishmentMapping.test.ts`, `replenishmentDecimal.test.ts` | ReplenishmentDetailPage renders owner review and approval modal with line quantity adjustments. `nativeReplenishmentMapping.ts` maps approval history records safely from backend `itemDecisions` (fields `itemId`, `approvedQtyBase`) and `lines`. Approval history tab renders exact line numbers (`#${lineNo}`) with zero-crash defensive fallbacks. 2026-11-14: approving an area-unit line rounds to 6 places then up to a whole piece before sending `approvedQtyBase` (100 m² gives 278); other units keep the exact rule and still refuse more than 6 decimals. The approved total uses the same rounding. |
| UC-07 | View purchase order list | FE-01 | ACTIVE | Implemented | Passed | `PurchaseOrdersListPage.test.tsx` | PurchaseOrdersListPage renders transparent filter bar on left (search by documentNo, supplier, receiving progress) and action buttons (`Làm mới` `variant="outline"`, `Tạo đơn mua hàng`) on right below `PageHeader`, status tabs, and data table displaying populated warehouse name and code, line previews, and supplier information. |
| UC-08 | View purchase order details | FE-01 | ACTIVE | Implemented | Passed | `PurchaseOrderDetailPage.test.tsx`, local browser | Sub-header action bar places `Quay lại` (`variant="outline"`) on left and `PurchaseOrderDraftActions` + `Tạo phiếu kiểm hàng` on right below `PageHeader` with standardized `space-y-6` spacing. Three tabs show receiving progress, linked inspections/purchase receipts/custody receipts/put-away tasks, and receiving history. Tab switching uses Ant Design Tabs from `@shared/ui` with restored border and padding. Start inspection requires `goods_receipt_inspection:create`. 2026-11-16: Accountant actions `Chốt thiếu` (OPEN/PARTIAL) and `Hủy PO` (when the server says `cancellable`). The progress line shows `Đã chốt thiếu` when nothing is outstanding and a quantity was short-closed. The shared `Dialog` title no longer overlaps the close button on phones. Tests: `PurchaseOrderDraftActions.test.tsx`, `PurchaseOrderProgressTable.test.tsx`; local browser on desktop and 375px; Warehouse Staff sees neither action. |
| UC-09 | Create Purchase Order | FE-01 | ACTIVE | Implemented | Partial | `CreatePurchaseOrderModal.test.tsx`, `PurchaseOrderDraftActions.test.tsx`, local browser | 2026-11-14: one PO line per RR line; "Tách dòng" is removed from the create and draft-edit dialogs (lots are split at inspection and receipt). An area-unit line prefills the remaining m² with 6 decimals (100.08) and blocks more; an older draft with two lines for one RR line cannot be saved until the extra line is removed. 2026-11-16: required `Đơn giá (VND)` per line with the order total in the create and draft-edit dialogs (no silent 0); draft edit prefills the saved price; the expected date prefills from the RR needed date in Vietnam time (10/12 no longer shows as 09/12). Browser: missing price blocked, 155000 × 40 saved as 6,200,000. |
| UC-10 | Update Unreceived PO Remainder | FE-01 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-11 | Record Supplier Order Confirmation | FE-01 | ACTIVE | Retired | Passed | `PurchaseOrderDetailPage.test.tsx` | Backend retired supplier-confirmations and amendments routes returning 404 per 2026-11-11 decision. Frontend removed legacy supplier confirmation column and replaced multi-schedule confirmation with single expected date reschedule command on UC-08. |
| UC-12 | Cancel Unreceived PO Remainder | FE-01 | ACTIVE | Implemented | Partial | `PurchaseOrderDraftActions.test.tsx`, local browser | 2026-11-16: one-step `Chốt thiếu` dialog with a per-line quantity capped by outstanding minus draft receipts, required reason, optional evidence through the shared `Upload` (Vietnamese "Chọn tệp"), and an irreversible warning. `Hủy PO` dialog with required reason for DRAFT or OPEN without linked documents. Browser: partial then full close, draft cancel, RR freed for a new PO. |
| UC-13 | Close Purchase Order | FE-01 | ACTIVE | Implemented | Partial | `PurchaseOrderDraftActions.test.tsx`, local browser | 2026-11-16: the PO shows `Đã đóng` after the remaining quantity is short-closed and its actions are hidden. Browser verified. |
| UC-14 | View goods receipt list | FE-01 | ACTIVE | Implemented | Passed | `ReceiptsListPage.test.tsx`, local browser | Reads `GET /goods-receipts`. Filters kind, status, warehouse, document number and month on the server in a transparent filter bar on left with `Tải lại` (`variant="outline"`) and `Tạo phiếu` on right below `PageHeader`. Table and pagination enclosed in standard white container card (`rounded-lg border bg-white p-6 space-y-4`). |
| UC-15 | View goods receipt details | FE-01 | ACTIVE | Implemented | Passed | `ReceiptDetailPage.test.tsx`, local browser | Detects kind from native detail. Purchase can post or open the dedicated put-away page. Other supports edit, submit, approval, posting and cancellation. Posted source receipts link back to the original workflow. `ReceiptDetailPage`, `OtherReceiptDetail`, `SourceReceiptDetail`, and `ReceiptCreatePage` place `Về danh sách`/`Quay lại` (`variant="outline"`) on left and remaining actions on right directly below `PageHeader`. |
| UC-16 | Create goods receipt from purchase order | FE-01 | ACTIVE | Implemented | Passed | `InspectionFormPage.test.tsx`, local browser | Inspection confirmation reads `resultRefs` and opens the generated purchase receipt. |
| UC-17 | View product list | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-18 | View product details | FE-02 | ACTIVE | Implemented | Passed | `accountantAccess.test.tsx`, `salesAccess.test.tsx`, `warehouseAccess.test.tsx` | Redesigned with master-detail layout, 1:1 image gallery with lightbox zoom, 1-click SKU copy, ERP specs matrix, scaled-up typography, NSX highlight metric placement, and removed version badge. History displays conversions with a missing UOM. |
| UC-19 | Create Product | FE-02 | ACTIVE | Implemented | Partial | `ProductCreatePage.test.tsx` | Component tests cover submitting the Vietnamese base unit code and rejecting a fractional carton conversion. |
| UC-20 | Update Product Information | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-21 | Change Product Status | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-22 | Define Packaging Conversion Version | FE-02 | ACTIVE | Implemented | Passed | `accountantAccess.test.tsx`, `warehouseAccess.test.tsx`, `UomFormModal.test.tsx` | ProductConversionModal dialog fixed (footer=null default), optional verificationReference without mandatory blocking rule, and realtime conversion creation mutation 2026-11-14: the UOM catalogue form has a "Diện tích (mm²)" field (read-only when editing) so an area unit can be defined. No UC row covers the UOM catalogue itself; logged here because it drives the generated M2 conversions. |
| UC-23 | Configure Warehouse Stock Policy | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-24 | View lot list | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-25 | View lot details | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-26 | Create Product Lot | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-27 | Update Product Lot Information | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-28 | View supplier list | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-29 | View supplier details | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-30 | Create Supplier | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-31 | Update Supplier Information | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-32 | Change Supplier Cooperation Status | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-33 | View Customer List | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-34 | View Customer Details | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-35 | Create Customer Delivery Reference | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-36 | Update Customer Delivery Reference | FE-02 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-37 | Inspect and Post Goods Receipt | FE-03 | ACTIVE | Implemented | Passed | `InspectionFormPage.test.tsx`, `ReceiptDetailPage.test.tsx`, local browser | Pre-fills acceptable quantity in the entered unit. Draft saves real receiving locations. Confirmation uses saved line IDs. On `/inspections`, search input + total counter (left) and `Làm mới`/`Tiếp nhận hàng` (right) sit on a transparent toolbar below `PageHeader`, above the white card containing underline-active `<Tabs>` and table. On `/custody-receipts` and `/custody-receipts/:id`, filter bar has transparent background and sub-header buttons align left (`Về danh sách` `variant="outline"` or filter) / right (`Tải lại`, `Tiếp nhận hàng`). Inspection create removes sticky button background and renders clear unmuted status tracking labels. 2026-11-16: inspection saves LOOSE ('Hàng lẻ (viên rời)'). Purchase receipt posts without packaging input. `CustodyDetailPage.test.tsx` checks OPEN for torn cartons and LOOSE for loose pieces, with optional measured volume. |
| UC-38 | View warehouse and location list | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-39 | View storage location details | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-40 | Create Storage Location | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-41 | Update Storage Location Information | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-42 | Change Storage Location Status | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-43 | View stock by lot, location, and quality status | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-44 | View inventory balance details | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-45 | Create Put-away Task | FE-04 | ACTIVE | Implemented | Passed | `PutawayTasksListPage.test.tsx`, [Receipt detail test](../src/features/receipts/detail/ReceiptDetailPage.test.tsx), local browser | The receipt detail links to the put-away planning page. `/putaway-tasks` and create mode in `PutawayTaskDetailPage` place action bar below `PageHeader` (`Tải lại` `variant="outline"` and `Lập lệnh cất` on right in list view; `Quay lại` `variant="outline"` on left in create view). Queue and tasks tables wrapped in white container cards (`p-6 space-y-4`). The browser run created a task for the unplanned quantity at a storage position. The page opens the existing task when one is present. |
| UC-46 | Confirm Put-away Task | FE-04 | ACTIVE | Implemented | Passed | `PutawayTaskDetailPage.test.tsx`, local browser and local MongoDB ledger | Task detail page loads task and location mappings without 404 popup by bypassing putaway-context query in view mode, and places `Về danh sách` (`variant="outline"`) on left and `Mở phiếu nhập` on right below `PageHeader`. The browser run confirmed placement from the task detail and verified the stock movement. The page shows actual and remaining quantities and sends the task version when confirming placement or cancelling the remainder. |
| UC-47 | View location movement list | FE-04 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-48 | View location movement details | FE-04 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-35; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-49 | Create location movement | FE-04 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-36; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-50 | Confirm actual location movement | FE-04 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-37; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-51 | View warehouse transfer list | FE-05 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-38; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-52 | View warehouse transfer details | FE-05 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-39; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-53 | Create Transfer Request | FE-05 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-54 | Review Transfer Request | FE-05 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-55 | Record Transfer Dispatch | FE-05 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-56 | Review Transfer Difference Resolution | FE-05 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-57 | View Copied Sales Order List | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-58 | View Copied Sales Order Details | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-46; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-59 | Create Copied Sales Order | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-47; current native contract. Local verification; browser E2E/live evidence not certified. New-SO source verifier D07/D08 remains undecided. |
| UC-60 | Update Eligible Sales Order Remainder | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-48; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-61 | Cancel Eligible Sales Order Remainder | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-48; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-62 | View Outbound Delivery List | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-49; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-63 | View Outbound Delivery Details | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-50; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-64 | Create Outbound Delivery | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-51; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-65 | View Picking Task List | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-52; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-66 | View Picking Task Details | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-53; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-67 | Create Picking Task | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-54; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-68 | Confirm Picking Task | FE-06 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-55; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-69 | View goods issue list | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-70 | View goods issue details | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-71 | Post Actual Goods Issue | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-72 | Prepare Goods Issue Draft | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-73 | View defective goods list | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-74 | View defective goods details | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-75 | Record Defect Inspection and Immediate Hold | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-76 | Submit Defective Goods Disposition Proposal | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-77 | Approve or reject defective goods disposition | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-78 | Record approved defective goods disposition | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-79 | View customer return list | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-80 | View customer return details | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-81 | Create Customer Return Request | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-82 | Decide Ordinary Customer Return Acceptance | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-83 | Review Eligible Customer Return Exception | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-84 | Inspect Customer Return | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-85 | Inspect Failed-Delivery Intake | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-86 | Post Customer Return Receipt | FE-07 | ACTIVE | Implemented | Passed | Local browser and local MongoDB ledger | Accepted source, evidence and receiving location. The source action opens the central receipt form. |
| UC-87 | Post Failed-Delivery Receipt | FE-07 | ACTIVE | Implemented | Passed | Local browser and local MongoDB ledger | Inspected source, opened-carton volume and evidence. The source action opens the central receipt form. |
| UC-88 | View supplier return request list | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-89 | View supplier return request details | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-90 | Create Supplier Return Request | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-91 | Confirm Supplier Return Dispatch | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-92 | Review Supplier Return Closure | FE-07 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-93 | View stocktake list | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-94 | View stocktake details | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-95 | Create Stocktake Session | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-96 | Activate Stocktake Session | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-97 | Record Stocktake Count Attempt | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-98 | Reconcile Stocktake Results | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-99 | Close Stocktake Without Variance | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-100 | View inventory adjustment request list | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-101 | View inventory adjustment request details | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-102 | Propose Stocktake Resolution | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-103 | Confirm Stocktake Resolution Execution | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-104 | Approve Stocktake Resolution | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-105 | Clear Stocktake Difference | FE-08 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-93; current native contract. Local verification; browser E2E/live evidence not certified. The surplus form accepts an optional occupied volume and omits packaging when left blank. |
| UC-106 | Sign in to the system | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-107 | View account list | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-108 | View account details | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-109 | Create Staff Account | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-110 | Update Staff Account Information | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-111 | Change Staff Account Status | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-112 | Assign roles and operation permissions | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-113 | View Operational Reports | FE-09 | ACTIVE | Implemented | Partial | [sales UI](../src/features/sales-execution/pages.test.tsx); [route grants](../src/app/routeAccess.test.ts); build | HieuDT plan UC-99; current native contract. Local verification; browser E2E/live evidence not certified. |
| UC-114 | View stock movement log | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-115 | View stock movement details | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-116 | Trace a product lot through source documents | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-117 | Compare Shortage Fulfilment Options | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-118 | Select Warehouse Supply Option | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-119 | Confirm Customer Fulfilment Choice | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-120 | Inspect and Post Transfer Receipt | FE-05 | ACTIVE | Implemented | Passed | Local browser and local MongoDB ledger | Posted dispatch, distinct receiver, damage reason and quarantine location. The source action opens the central receipt form. The transfer workspace also displays dispatch progress and discrepancy resolution. |
| UC-121 | Export or Print Stocktake Count Sheet | FE-08 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-122 | Verify Historical Customer Delivery Source | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-123 | Record External Document Reference | FE-09 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-124 | View WIR List | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-125 | View WIR Details | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-126 | Create Linked WIR | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-127 | Update Linked WIR | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-128 | Cancel Eligible WIR Remainder | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-129 | Confirm Customer Delivery with Photo Evidence | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-130 | Confirm Full External Payment Receipt | FE-06 | ACTIVE | TBD | TBD | TBD | TBD |
| UC-131 | Reset Own Password by Email | FE-09 | ACTIVE | Not started | Not tested | — | Forgot Password currently shows support instructions. OTP request and verification forms are pending. |
| UC-132 | Initiate User Password Reset as Administrator | FE-09 | ACTIVE | Not started | Not tested | — | The account edit form accepts a password directly. The reset request action and verification form are pending. |

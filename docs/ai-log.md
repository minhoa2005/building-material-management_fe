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

### 2026-12-06 - Tests written first for unit names on purchasing screens (plan "Đơn vị tính lấy từ danh mục", part 3)

- **Tool and model:** Claude Code (Claude Opus 5.5).
- **Prompt summary (sanitized):** After the backend part 2, write the frontend tests for part 3 of the carton-unit plan.
- **Result used:**
  - Shared unit catalogue fixture `test/msw/uoms.ts` (`PIECE` "Viên", `BOX` "Hộp", inactive `OLD`; `CRATE` missing) and a default empty `GET */uoms` handler in `test/msw/handlers.ts`.
  - Ten cases across `useUnitName` (`cartonLabel`, `unitSelectOptions`), RR list and mapping, PO list mapping, `orderedBaseNote` and `PurchaseOrderProgressTable`, inspection `describeQuantities`, `formatPoLineQty`, `packagingLabels`, `piecesPerCartonLabel`, `ReceiptLinesTable` and `SourceReceiptLinesGrid`.
  - The tests define new helper names and parameters; the plan records them so the implementation can follow or rename them.
- **Intervention:** Adopted (pending user review).
- **Human changes:** None yet. Label wording ("Hộp nguyên", "Hộp mở/rách", "Viên / hộp") follows the user's decision 3 of 06/12/2026.
- **Files affected:** `test/msw/uoms.ts`, `test/msw/handlers.ts`, `test/shared/lib/useUnitName.test.tsx`, `test/features/replenishments/unitNames.test.tsx`, `test/features/purchase-orders/unitNames.test.tsx`, `test/features/inspections/unitNames.test.ts`, `test/features/receipts/unitNames.test.tsx`, [rtm.md](rtm.md), [plan](../../PLAN_don_vi_thung_tu_danh_muc.md).
- **Validation performed / not performed:** Vitest on the five new files: 10/10 fail for the expected reasons (missing `@shared/lib/useUnitName`, missing helpers, screens still showing "Thùng" or raw codes). Existing frontend suites were not run because no source file changed. Part 3 itself is not implemented.

### 2026-12-05 - Inspection compares counts with the quantity still receivable (UC-37)

- **Tool and model:** Claude Code (Claude Opus 5.5). Codex (gpt-6.2-sol, xhigh) and Antigravity (gemini-4-neon-high) reviewed the rejected alternative read-only.
- **Prompt summary (sanitized):** Explain whether a draft purchase receipt blocks a new inspection and how the over-quantity warning appears. Evaluate a council suggestion to stop counting draft receipts against the PO remainder. Then make the inspection screen show the quantity still receivable.
- **Result used:**
  - The analysis found that creating an inspection is never blocked. Confirming one blocks when accepted quantity exceeds ordered − received − short-closed − draft receipts.
  - The alternative of blocking at receipt posting was reviewed with Codex and Antigravity. Both found that a losing draft gets stuck once the PO is completed (inspection reopen needs an open PO), and that the change touches about 10 files plus a new command. The user kept the current rule; the meeting minutes did not require the change.
  - `InspectionLinesGrid` column **Thực nhận / Đặt mua** became **Thực nhận / Còn nhận**. It shows accepted count against `acceptanceHeadroomQtyBase`, the same limit the server checks on confirm. It turns red with "Vượt N" text when over, and adds a breakdown line "Đặt · Đã nhập · Nháp · Chốt thiếu" when those quantities exist.
  - `receiving.types.ts` adds the optional `cancelledQtyBase` that the inspection context already returns.
- **Intervention:** Adopted.
- **Human changes:** The user decided to keep counting draft receipts against the PO and asked for the column change. The change was included in the user's commit `4c6f8e1`.
- **Files affected:** `src/features/inspections/components/InspectionLinesGrid.tsx`, `src/shared/types/receiving/receiving.types.ts`, `test/features/inspections/detail/InspectionFormPage.test.tsx`.
- **Validation:** The updated column test and the new draft-receipt test pass. `tsc --noEmit` reports no error in the changed files. `test/features/inspections` has 13 other failures in carton-default and lot-lock tests from the same commit's carton work, including `inspectionQuantities.test.ts`, which this change does not touch. Not run: `pnpm lint`, `pnpm ui:check`, browser check. The mobile cards still lack the receivable comparison.

### 2026-12-05 - Quantities as cartons plus loose pieces (QĐ-02, BR-CM-08)

- **Tool and model:** Claude Code (Claude Opus 5.5).
- **Prompt summary (sanitized):** Implement phase 5 of the 02/12/2026 purchasing decision plan: show "X Thùng + Y Viên" without m² on RR, PO and inspection screens.
- **Result used:**
  - `formatCartons` groups thousands and is the shared display. Pieces per carton come from the line's lot, then `packagingSnapshot`, then the server's `fallbackPiecesPerCarton`.
  - RR list and detail, PO list and progress table, and the "= ..." note in the PO create/edit modals use it. The RR detail shows the chosen lot. The inspection line and totals drop m².
  - `quantityBreakdown` (RR quantity hint) reads "X Thùng + Y Viên = N Viên" and no longer lists m² or other units. `orderUnitQuantity` and its test were removed (no caller left).
- **Intervention:** Adopted (pending user review).
- **Human changes:** The user supplied the plan and the 03/12/2026 fallback rule.
- **Files affected:** `src/shared/components/CartonQtyInput.tsx`, `src/shared/lib/unitQuantity.ts`, `src/shared/types/{purchase-orders,replenishments}/*.types.ts`, `src/features/replenishments/**`, `src/features/purchase-orders/**`, `src/features/inspections/{components,detail}/*`, and their tests.
- **Validation:** `tsc --noEmit` and ESLint on `src` passed (one existing warning in `sales-delivery`). Vitest on purchase-orders, replenishments, inspections, receipts and shared: every phase 5 test passes, including the prepared `ReplenishmentCartonDisplay`, `PurchaseOrderProgressTable`, `inspectionQuantities` and `CartonQtyInput` cases. `InspectionFormPage` passes 35/35 with `--testTimeout=60000`; at the default 5 s a few inspection tests time out under parallel load. Still failing and not touched: the DatePicker/FloatingInput tests in `test/shared/ui` (an unfinished migration). Not checked in the browser.

### 2026-12-04 - Lot picker at inspection and reopening a confirmed inspection (UC-26, UC-37)

- **Tool and model:** Claude Code (Claude Sonnet 5.5, then Claude Opus 5.5 for the follow-up analysis).
- **Prompt summary (sanitized):** Implement phases 3 and 4 of the 02/12/2026 purchasing decision plan (QĐ-01, QĐ-08) after checking that the prepared tests are ready; later explain the remaining red tests and discuss duplicate receiving.
- **Result used:**
  - `LotPickerModal` on each inspection line: the worker types the lot number printed on the carton, confirms a matching lot after comparing tone, calibre and pieces per carton, or registers a new lot with tone and calibre required. No line has a lot preselected, even when the product has one lot.
  - `LotFormFields` replaces `CreateLotDialog`; command errors show inline instead of being lost.
  - `InspectionFormPage` shows **Mở lại phiếu kiểm** when `capabilities.reopen` is true and calls `useReopenInspectionMutation`; **Sửa kết quả kiểm** follows `capabilities.correct`, which now needs a posted and reversed receipt.
  - The duplicate receiving analysis led to decision QĐ-09 (handling labels on confirmed inspections and blocking a new inspection while one needs re-inspection). It is recorded in BE `git_doc` and not implemented in the FE.
- **Intervention:** Adopted (pending user review).
- **Human changes:** The user supplied the plan and decisions. Existing inspection tests that relied on an automatic lot were given an explicit lot-picking step.
- **Files affected:** `src/features/inspections/components/LotPickerModal.tsx` (new), `src/features/inspections/components/InspectionLinesGrid.tsx`, `src/features/inspections/detail/InspectionFormPage.tsx`, `src/features/inspections/api/inspectionsApi.ts`, `src/features/lots/components/LotFormFields.tsx` (new), `src/features/lots/components/CreateLotDialog.tsx` (deleted), `src/features/lots/components/index.ts`, `src/shared/types/receiving/receiving.types.ts`, `test/features/inspections/detail/InspectionFormPage.test.tsx`, `test/features/inspections/detail/InspectionQuantitySync.test.tsx`, [FE RTM](rtm.md).
- **Validation:** `npx vitest run test/features/inspections test/features/custody test/features/lots --testTimeout=60000` passed 57/58; the remaining case is the phase 5 m² display test (`describes totals without m²`), written ahead of that phase. `tsc --noEmit` and ESLint on the changed files passed. Local browser run on an isolated database: created a lot, confirmed the inspection, reopened it and confirmed it again, getting a new receipt. Not checked in the browser: picking an existing lot and the duplicate-lot error.

### 2026-11-30 - Keep saved carton factors on the replenishment edit form (UC-04)

- **Tool and model:** Claude Code (plan: Claude Opus 5.5; implementation: Claude Sonnet 5.5).
- **Prompt summary:** Show the factor the server keeps on a saved draft line after the carton lookup order changed to lot first.
- **Result used:** `savedFactor` keeps the stored factor until product, unit or lot changes; used by the quantity breakdown, quantity validation and the warning dialog.
- **Intervention:** Adopted (pending user review).
- **Human changes:** The user supplied the business rules.
- **Files affected:** `src/features/replenishments` (create page, draft editor, product table and its test, utils, types).
- **Validation:** `npm run typecheck` and ESLint on `src/features/replenishments` passed; Vitest `features/replenishments` and `features/purchase-orders` 164/165 together (one existing case timed out at 15 s), that file alone 9/9. Browser check on an isolated local database: saved line 10 cartons = 40 pieces, new line 50; saving from the UI, denied roles and narrow widths not checked.

### 2026-11-29 - Make lot selection optional on carton replenishment lines (UC-03, UC-04)

- **Tool and model:** Claude Code (implementation) and Antigravity, Gemini 4 (review and documentation sync).
- **Prompt summary:** Remove the mandatory lot requirement on carton lines in the Replenishment Request form so users can submit carton quantities using the server's two-way conversion fallback, and review/sync the change.
- **Result used:** Removed the `required` validation rule on `lotId` for `isCarton` units in `ReplenishmentProductTable.tsx` so carton lines without a lot preview using `basePerUnit` from `GET /api/replenishments/options` and submit with `lotId` omitted. Added a component test covering carton conversion (`3 BOX → 12 Viên`) and `lotId` validation without selecting a lot.
- **Intervention:** Adopted.
- **Human changes:** User requested removing the mandatory lot rule on carton RR lines and asked to review and sync documentation.
- **Files affected:** [ReplenishmentProductTable.tsx](../src/features/replenishments/components/ReplenishmentProductTable.tsx), [ReplenishmentProductTable.test.tsx](../test/features/replenishments/components/ReplenishmentProductTable.test.tsx), and [FE RTM](rtm.md).
- **Validation:** `pnpm typecheck` passed, ESLint on both changed files passed with 0 errors/warnings, and `pnpm vitest run src/features/replenishments/components/ReplenishmentProductTable.test.tsx` passed 7/7 tests. Full FE test suite and live browser check were not run.

### 2026-11-29 - Move loose-goods unit validation inline to the Unit column (UC-37)

- **Tool and model:** Antigravity, Gemini 4.
- **Prompt summary:** Review the FE/BE change blocking carton unit with `LOOSE` packaging on Goods Inspection lines and apply the recommended fixes.
- **Result used:** Extracted `looseUnitError` (also handling missing `baseUnit` when the selected unit is a carton unit), suppressed misleading fractional-carton errors on `LOOSE` rows, rendered inline error state (`status="error"`, `aria-invalid`, `aria-describedby`, `role="alert"`) directly in the **Đơn vị** column with immediate clearing on valid edits, and expanded unit and form tests for create-to-confirm, legacy draft confirmation blocking, and correction blocking.
- **Intervention:** Adopted.
- **Human changes:** User approved applying the review recommendations.
- **Files affected:** [Inspection quantities](../src/features/inspections/components/inspectionQuantities.ts), [inspection quantities tests](../test/features/inspections/components/inspectionQuantities.test.ts), [inspection lines grid](../src/features/inspections/components/InspectionLinesGrid.tsx), [inspection form](../src/features/inspections/detail/InspectionFormPage.tsx), [inspection form tests](../test/features/inspections/detail/InspectionFormPage.test.tsx), and [FE RTM](rtm.md).
- **Validation:** 33/33 focused inspection tests passed (`inspectionQuantities.test.ts` 5/5, `InspectionFormPage.test.tsx` 28/28), ESLint on changed files passed, `pnpm typecheck` passed, and `impeccable detect` reported 0 findings. `pnpm ui:check` and `ui-visual-test` could not be run because `scripts/ui-check.sh` and the `ui-visual-test` skill do not exist in the workspace; full FE test suite and live browser check were not run.

### 2026-11-29 - Simplify Goods Inspection choices (UC-37)

- **Tool and model:** Codex, GPT-6 family.
- **Prompt summary:** Review the quality, packaging, and decision dropdowns. Plan and implement the reduced lists for create, edit draft, and correct inspection.
- **Result used:** Reduced the dropdowns to 2 quality, 3 packaging, and 2 decision choices. **Cần xử lý** sets **Tạm giữ** and clears the receiving bay. A legacy **Từ chối** stays visible and requires a new decision before splitting, confirming, or submitting a correction. The form uses the existing API codes.
- **Intervention:** Edited.
- **Human changes:** The user approved the option sets and requested the shorter label **Thùng mở/rách** before implementation.
- **Files affected:** [Inspection line grid](../src/features/inspections/components/InspectionLinesGrid.tsx), [inspection form](../src/features/inspections/detail/InspectionFormPage.tsx), [form tests](../test/features/inspections/detail/InspectionFormPage.test.tsx), and [FE RTM](rtm.md).
- **Validation:** The current inspection suite passed all 31 tests across 2 files. The implementation pass also passed TypeScript, Vite build, and changed-file ESLint. Playwright checked draft save and permissions against mocked APIs at 1440 px and 390 px in that pass. Repository-wide lint reported two existing errors in `roleNavigation.test.ts`. The full FE test suite and a live FE-to-BE browser run were outside this verification.

### 2026-11-26 — Reconcile sales, return and form-spacing documentation

- **Date:** 2026-11-26
- **Work item / change:** Align current FE guidance with the merged BE and FE main branches. Record scheduled Sales Orders and standalone external-reference SALE as separate paths; update Customer Return and Supplier Return behavior; capture the form-spacing fixes already merged on FE main.
- **Tool and model:** Codex, GPT-6.
- **Prompt summary (sanitized):** Read the latest BE and FE documentation, find sections related to the current sales/return work, correct obsolete statements, and update missing guidance one file at a time.
- **Result used:** `context.md` now documents the current sale paths, source-lot return caps, inspection without stock movement, and supplier ACK/closure without a second stock movement. `DESIGN.md` clarifies Sales responsibilities and a 16px gap between the last note/field block and form actions. `rtm.md` records current FE coverage for UC-71/72 and UC-79–92, with partial verification where applicable. The FE spacing changes are in main commits `ab51ae4`, `0024839`, and `1626c10`.
- **Intervention:** Edited.
- **Human changes / reason for rejection:** No runtime code changed; this entry records the requested documentation reconciliation.
- **Files affected:** `context.md`, `DESIGN.md`, `docs/rtm.md`, `docs/ai-log.md`.
- **Validation performed / not performed:** Reviewed current source test names and merged backend contracts; `git diff --check` passed for the documentation changes. No FE tests or browser visual checks were run for this docs-only update. The 25 November focused FE result remains 27/32, with five jsdom/Ant Design event-handling failures and no browser visual run.

### 2026-11-25 — Plan and review: move receiving code out of `features/purchase-orders` (UC-15, UC-37)

- **Work item:** Pure refactor, done together with the BE split of `po-receiving`. AI wrote the plan and reviewed the implementation; the user implemented it.
  - **Plan:**
    - Move `receivingApi.ts`, `receivingMappers.ts` (with its test) and `PurchaseEvidenceField.tsx` from `features/purchase-orders` to `features/receiving`; other features already used them.
    - Move `PurchaseReceiptReverseModal.tsx` to `features/receipts/detail`.
    - Move `ApiResponse` to `shared/api/apiResponse.ts`. `purchaseOrdersApi.ts` keeps re-exporting it.
    - No UI, route or API change.
  - **Review findings:**
    - The move is correct.
    - An unrelated change sits in the same working tree: in `ReplenishmentDetailPage.tsx` the owner cancel button now checks `hasActivePurchaseOrder`, with two new tests. It should go in a separate commit.
- **Tool and model:** Claude Code (Claude Opus 5.5).
- **Prompt summary:** Plan the split of the receiving module, including FE files used by other features, and review the implementation.
- **Result used:** Plan file `PLAN_tach_module_po_receiving.md` in the workspace root, outside the `be/` and `fe/` repositories, and the review findings.
- **Intervention:** Edited.
- **Human changes:** The user revised the plan after another agent's review and implemented the code.
- **Files affected:** `docs/ai-log.md`, `docs/rtm.md` (UC-37 note). Implementation by the user: `src/features/receiving/**`, `src/features/receipts/detail/PurchaseReceiptReverseModal.tsx`, `src/shared/api/apiResponse.ts`, `src/features/purchase-orders/api/purchaseOrdersApi.ts` and import updates in the features that use them.
- **Validation:**
  - `tsc --noEmit`, lint and build passed.
  - Vitest: 203 tests, 199 passed. The 4 failures were judged to be existing or timeout failures unrelated to the move.
  - Not checked in a browser.

### 2026-11-20 — Mark a replaced inspection and link to its replacement (UC-37)

- Date: 2026-11-20
- Work item / change: `InspectionFormPage` shows a warning, "Kết quả kiểm này đã được thay bằng phiếu …", with a "Xem phiếu thay thế" button when the BE detail returns `replacedBy`. The correction button is hidden because the BE sets `capabilities.correct` to false.
- Tool and model: Claude Code (Claude Opus 5.5)
- Prompt summary: the user asked to show on the old inspection that it was replaced and to link it to the replacement.
- Result used: a `replacedBy` type on `ReceivingDocument`, the banner and one Vitest case.
- Intervention: Adopted
- Human changes: none.
- Files affected: `src/features/purchase-orders/api/receivingApi.ts`, `src/features/inspections/detail/InspectionFormPage.tsx`, `src/features/inspections/detail/InspectionFormPage.test.tsx`, `docs/rtm.md`.
- Validation: `InspectionFormPage.test.tsx` 20/20 and `tsc --noEmit` passed. The banner was not checked in a browser.

### 2026-11-20 — FE implementation: custody cancel/reverse, optional reversal evidence, and inspection correction flow (UC-15, UC-37)

- **Work item:** Implement FE phases 4 and 5 of `PLAN_dao_phieu_nhap_va_giu_ho.md`.
- **Tool and model:** Antigravity (Gemini).
- **Prompt summary (sanitized):** Implement the frontend part of `PLAN_dao_phieu_nhap_va_giu_ho.md`.
- **Result used:**
  - `custodyApi.ts`: added `cancelCustodyReceipt`, `getCustodyReversalPreflight`, and `reverseCustodyReceipt` (invalidating/providing `PurchaseOrders`).
  - `CustodyDetailPage.tsx` & `CustodyReverseModal.tsx`: added `Hủy phiếu` (`CancelDraftModal`) for `DRAFT`, `Đảo phiếu` (`CustodyReverseModal` with preflight, required reason, optional `PurchaseEvidenceField`, and `useRetryableCommand`), `CANCELLED`/`REVERSED` status labels, and post-reversal alert `"Hàng đã gỡ khỏi sổ; sửa kết quả kiểm để nhận lại"`.
  - `CustodyListPage.tsx`: added `CANCELLED` ("Đã hủy") and `REVERSED` ("Đã đảo") status labels and filters.
  - `PurchaseEvidenceField.tsx` & `PurchaseReceiptReverseModal.tsx`: added optional `label` prop (`"Tệp đính kèm (tùy chọn)"`) and removed mandatory evidence blocking while preserving `evidenceBusy` guard and optional `evidenceIds` submission.
  - `inspectionsApi.ts`, `InspectionCorrectionModals.tsx`, `InspectionFormPage.tsx`, `receivingApi.ts`, `nativeDocuments.ts`: added `capabilities.correct`, `getCorrectionPreflight`, `replaceInspection`, and dialog-assisted inline correction flow (`Sửa kết quả kiểm` -> blocker modal with links when blocked, or unlocks existing form inputs and lines table immediately when eligible -> confirmation modal with required reason, optional evidence, mid-flight `fieldErrors` blocker handling, `useRetryableCommand`, and navigation to the new `DRAFT` replacement inspection).
  - Updated `CustodyListPage.test.tsx`, `CustodyDetailPage.test.tsx`, `ReceiptDetailPage.test.tsx`, and `InspectionFormPage.test.tsx`.
- **Intervention:** Adopted.
- **Human changes / reason for rejection:** None.
- **Files affected:** `src/features/custody/**`, `src/features/inspections/**`, `src/features/purchase-orders/api/{nativeDocuments.ts,receivingApi.ts}`, `src/features/purchase-orders/detail/components/receiving/modals/{PurchaseEvidenceField.tsx,PurchaseReceiptReverseModal.tsx}`, `src/features/receipts/detail/ReceiptDetailPage.test.tsx`, `docs/rtm.md`, `docs/ai-log.md`.
- **Validation performed / not performed:** Verified `pnpm typecheck`, targeted `eslint` on touched files, `impeccable detect`, and all 4 targeted Vitest suites (`CustodyListPage.test.tsx`, `CustodyDetailPage.test.tsx`, `ReceiptDetailPage.test.tsx`, `InspectionFormPage.test.tsx`). Not performed: full Vitest suite and live browser visual run.

### 2026-11-20 — Analysis and plan: custody receipt cancel/reverse, optional evidence on reversal, inspection correction UI (UC-15, UC-37)

- **Work item:** Analysis and implementation plan only. No code changed.
  - **Findings:**
    - No FE calls `/goods-inspections/:id/corrections`, so there is no inspection correction UI.
    - `CustodyDetailPage` has only the put-away (`Cất giữ`) action; it has no cancel or reverse.
    - `PurchaseReceiptReverseModal` disables submit until an evidence file is attached (lines 49 and 160).
    - The OTHER receipt detail has no reverse action.
  - **Decision (user):**
    - the custody page gets `Hủy phiếu` (draft) and `Đảo phiếu` (posted, preflight, reason required, evidence optional);
    - the receipt reverse dialog makes evidence optional;
    - a confirmed inspection gets `Sửa kết quả kiểm`: preflight first, list the blocking documents with links, then a prefilled correction form with a required reason and optional evidence;
    - return workflows are out of scope.
- **Tool and model:** Claude Code (Claude Opus 5.5).
- **Prompt summary:** Same session as the BE entry of 2026-11-20: review receipt reversal and draft cancellation, design custody cancel/reverse and correction blockers, write a plan for another agent.
- **Result used:** Plan file `PLAN_dao_phieu_nhap_va_giu_ho.md` in the workspace root, outside the `be/` and `fe/` repositories.
- **Intervention:** Edited.
- **Human changes:** The user chose the rules, removed the evidence requirement, and limited the scope to receipts, custody receipts and the purchase/receiving flow.
- **Files affected:** `fe/docs/ai-log.md`, `fe/docs/rtm.md`. Planned FE scope: `src/features/custody/{api/custodyApi.ts,detail/CustodyDetailPage.tsx,list/CustodyListPage.tsx}`, `src/features/purchase-orders/detail/components/receiving/modals/PurchaseReceiptReverseModal.tsx`, `src/features/inspections/{api/inspectionsApi.ts,detail/InspectionFormPage.tsx}` and their tests.
- **Validation:** Code reading only. No tests or browser run, because no code changed.

### 2026-11-19 - Piece-based rounding, quantity overwrite, and VNĐ currency in FE (UC-03, UC-06, UC-09, UC-15, UC-37)

- **Work item:** Implement the FE part of `PLAN_lam_tron_theo_vien_RR_PO.md`: base pieces (`qtyBase`) as source of truth, automatic overwrite of area quantities on blur/unit-switch, whole-unit integer enforcement, removal of `approvedEnteredQty` and `capToApprovedEntered`, and `VNĐ` currency formatting.
- **Tool and model:** Antigravity.
- **Prompt summary (sanitized):** Implement the FE part of `PLAN_lam_tron_theo_vien_RR_PO.md`, without modifying BE (report any BE discrepancies only).
- **Result used:** Added `src/shared/lib/unitQuantity.ts` (`normalizeQuantity`, `baseToUnitQty`, `quantityBreakdown`, `isWholeUnit`, `roundsAreaUnit`) matching BE conversion math; updated `formatCurrency` to `… VNĐ`; removed `approvedEnteredQty` and "Làm tròn lên" badges from RR create/edit/detail/history; replaced `capToApprovedEntered` and updated PO create/draft-edit modals, progress/items tables, inspection grid, and receipt review; updated `context.md`, `docs/rtm.md`, and `docs/ai-log.md`.
- **Intervention:** Adopted.
- **Human changes / reason for rejection:** None.
- **Files affected:** `src/shared/lib/{format.ts,index.ts,unitQuantity.ts,unitQuantity.test.ts}`, `src/features/replenishments/**`, `src/features/purchase-orders/**`, `src/features/inspections/components/InspectionLinesGrid.tsx`, `src/features/receipts/detail/PurchaseReceiptReview.tsx`, `context.md`, `docs/rtm.md`, `docs/ai-log.md`.
- **Validation performed / not performed:** `pnpm --dir fe typecheck` (`tsc --noEmit`) passed with 0 errors. `pnpm --dir fe exec eslint src/shared/lib src/features/replenishments src/features/purchase-orders src/features/inspections src/features/receipts` passed with 0 errors/warnings (`pnpm --dir fe lint` failed on 2 unrelated pre-existing files: `.claude/hooks/agent-guard.mjs` and `src/features/warehouse-3d/Scene.tsx`). Targeted Vitest passed 17/17 files (136/136 tests) for `unitQuantity`, RR, PO, inspections, and receipts; secondary formatCurrency feature suites passed 15/18 concurrent (3 cold-start timeouts at 15000ms under concurrent lint) and 3/3 (20/20 tests) when re-run standalone. Not performed: full single-pass FE Vitest suite and live browser check.

### 2026-11-18 - PO quantity hint and limit stop at the approved amount in the RR unit (UC-09)

- **Work item:** Make the create and draft-edit PO dialogs match the backend rule that a line in the RR's own unit cannot exceed the approved amount.
- **Tool and model:** Claude Code (Sonnet 5.5).
- **Prompt summary:** The dialog showed "Tối đa 5 M2" for an RR approved at 4 M2; cap it at the approved amount when the unit is the same.
- **Result used:** New `capToApprovedEntered` in `purchaseOrderLineUtils.ts`, applied to the limit, the error text and the unit-change prefill in both dialogs when the selected unit is the RR unit. A different unit keeps the whole-package allowance. The expectation in `CreatePurchaseOrderModal.test.tsx` changed to "Tối đa 4 M2" and a unit test was added.
- **Intervention:** Edited.
- **Human changes / reason for rejection:** The user decided the rule.
- **Files affected:** `src/features/purchase-orders/components/{purchaseOrderLineUtils.ts,purchaseOrderLineUtils.test.ts,CreatePurchaseOrderModal.tsx,CreatePurchaseOrderModal.test.tsx}`, `src/features/purchase-orders/detail/components/EditPurchaseOrderDraftModal.tsx`, `docs/rtm.md`.
- **Validation performed / not performed:** `vitest src/features/purchase-orders` ran 80 tests with 3 failing: `maxEnteredQty` for 278 pieces (100.079999 instead of 100.08), `orderedBaseQuantity` (29 instead of 28), and the m² prefill case still expecting the old "Tối đa 101 m²" text. These do not come from the new cap; I did not run the suite before the change, so whether they failed earlier is unconfirmed, and the earlier 75/75 report conflicts with them. Not performed: type check, browser check, lint, the full FE suite. Older approvals without `approvedEnteredQty` use a derived amount that can be stricter than the backend.

### 2026-11-18 - Approved amount in the line unit on approval and PO dialogs (UC-06, UC-09)

- **Work item:** Send and show the approved amount in the line's entered unit, and show the piece equivalent and rounding overrun on the PO line.
- **Tool and model:** Claude Code (Sonnet 5.5, then Opus 5.5 for the analysis).
- **Prompt summary:** Fix the PO create dialog showing 4.14–4.32 m² for a 4 m² approval, and add a note when rounding up to whole pieces or cartons exceeds the approved amount.
- **Result used:** The approval sends `approvedEnteredQty`. Lines and history show "4 m² (12 viên)" when the line unit differs from the base unit. The PO create dialog prefills and shows the approved amount in the line unit; older approvals made in full use the requested quantity. The create and draft-edit PO dialogs add "= N viên" and "vượt lượng duyệt M viên do làm tròn" through `orderedBaseQuantity` / `orderedBaseNote`.
- **Intervention:** Edited.
- **Human changes / reason for rejection:** The user chose the approach and asked for the PO part and the fix for the 4.14 m² mismatch.
- **Files affected:** `src/features/replenishments/{replenishmentTypes.ts,api/nativeReplenishmentMapping.ts,api/nativeReplenishmentMapping.test.ts,detail/ReplenishmentDetailPage.tsx,detail/components/ReplenishmentLinesTab.tsx,detail/components/ReplenishmentHistoryTab.tsx}`, `src/features/purchase-orders/components/{purchaseOrderLineUtils.ts,purchaseOrderLineUtils.test.ts,CreatePurchaseOrderModal.tsx,CreatePurchaseOrderModal.test.tsx}`, `src/features/purchase-orders/detail/components/EditPurchaseOrderDraftModal.tsx`.
- **Validation performed / not performed:** Replenishment API and detail tests passed 25/25, the purchase-order tests passed 75/75 including a regression for 4 m² and the rounding note, and `tsc --noEmit` reported no errors. Not performed: browser check, lint, the full FE suite. Older approvals reduced below the request still show a converted-back amount that can differ in the decimals.

### 2026-11-16 - Inspect and receive loose pieces

- **Work item:** Implement the approved packaging and volume changes for UC-15, UC-37 and the stocktake closure form.
- **Tool and model:** Codex.
- **Prompt summary:** Implement `PLAN_uoc_tinh_the_tich_hang_le.md`.
- **Result used:** Inspection selects Hàng lẻ (viên rời). Purchase receipt posts without a volume field. Custody, return and stocktake forms accept an optional measured volume for applicable lines.
- **Intervention:** Adopted.
- **Human changes / reason for rejection:** None observed.
- **Files affected:** Inspection, receiving and custody DTOs and forms, return command and quantity mapping, stocktake close panel and their test coverage.
- **Validation performed / not performed:** Typecheck and 39 focused tests passed. The full FE suite passed 598 tests and reproduced the same 15 failures as the baseline. Chrome with mocked API responses verified inspection and receipt posting at 1440 px and 390 px, and denied inspection access without permissions. The repository's UI-check scripts were unavailable in this checkout.

### 2026-11-16 — Analysis and plan: remove mandatory packaging volume entry; add "Hàng lẻ" packaging condition (UC-15, UC-37)

- **Work item:** Analysis and implementation plan only. No code changed.
  - **Finding:** `PackagingEditor` is never shown on the purchase receipt draft. `useReceiptActions` filters `receipt.lines` by `details.packagingCondition`, but the BE `copyItem` does not copy `details` onto receipt lines. So no loose-goods choice appears, and OPENED/TORN/UNKNOWN lines are rejected by the BE. `ReceiptDetailPage.test.tsx` mocks `details`, which hides the defect. This was inferred from the code and not reproduced in the browser.
  - **Inconsistent mapping today:** `SourceReceiptForm` and `CustodyDetailPage` map TORN/UNKNOWN → LOOSE, while the purchase flow defaults to OPEN.
  - **Decision (user):** the BE estimates the volume from the batch and product, so the FE does not require it. Add the inspection packaging condition `LOOSE` ("Hàng lẻ (viên rời)").
  - **Planned changes:** add the option in `InspectionLinesGrid` and the return-workflow form. Unify the mapping to SEALED → SEALED, LOOSE → LOOSE, other → OPEN. Remove `PackagingEditor` and its validation from the purchase receipt. Make the volume fields optional in returns, custody and stocktake close.
- **Tool and model:** Claude Code (Claude Opus 5.5).
- **Prompt summary:** Same session as the BE entry. Check whether hand-entered volume is realistic, trace the inspection-to-portion mapping, explain the missing loose-goods choice, plan the change, and log it.
- **Result used:** Plan file `PLAN_uoc_tinh_the_tich_hang_le.md` in the workspace root, outside the `be/` and `fe/` repositories.
- **Intervention:** Edited.
- **Human changes:** The user chose BE estimation with hand entry only as a fallback, and the new `LOOSE` condition.
- **Files affected:** `fe/docs/ai-log.md`, `fe/docs/rtm.md`. Planned FE scope: `src/features/inspections/{components/InspectionLinesGrid.tsx,api/inspectionsApi.ts}`, `src/features/purchase-orders/{api/receivingApi.ts,detail/components/receiving/PackagingEditor.tsx}`, `src/features/receipts/{detail/hooks/useReceiptActions.ts,detail/PurchaseReceiptReview.tsx,create/SourceReceiptForm.tsx,api/receiptsApi.ts}`, `src/features/custody/`, `src/features/return-workflows/{command.tsx,quantity.ts}`, `src/features/stocktakes/components/ClosePanel.tsx`, related tests.
- **Validation:** Code reading only. No tests or browser run, because no code changed.

### 2026-11-16 — PO unit price, one-step short closure, PO cancellation and PO UI fixes (UC-08, UC-09, UC-12, UC-13)

- **Work item:** Follow the BE purchase changes and fix the issues found in the browser check:
  - **Unit price:** the create and draft-edit PO dialogs require `Đơn giá (VND)` per line and show the order total; the API serializer no longer substitutes `0`. Draft edit prefills the saved price.
  - **Short closure:** new `ClosePurchaseOrderRemainderModal` (`Chốt thiếu`) with a per-line quantity capped by outstanding minus draft receipts, required reason, optional evidence and an irreversible warning.
  - **PO cancellation:** the unused legacy `CancelPurchaseOrderModal` was rewritten for `POST /purchase-orders/:id/cancel`; `Hủy PO` shows only when the server returns `cancellable`.
  - **UI fixes:** the expected date prefills from the RR needed date in Vietnam time (10/12 showed as 09/12); the shared `Dialog` title reserves space for the close button and wraps long codes; the PO evidence field uses the shared `Upload` with Vietnamese text instead of a native file input; a short-closed line shows `Đã chốt thiếu` in the progress table.
- **Tool and model:** Claude Code (Claude Fable 5.2, then Claude Opus 5.5).
- **Prompt summary:** Add PO price entry; implement one-step short closure and PO cancellation; check the UI in the browser; fix the four UI issues found, in Vietnamese and with the project UI library; update this log and the RTM.
- **Result used:** FE code and tests listed below.
- **Intervention:** Edited.
- **Human changes:** The user chose the short-closure option, optional evidence and the PO cancellation scope, and asked for the UI fixes to use Vietnamese text and the project UI library.
- **Files affected:** `fe/src/features/purchase-orders/api/purchaseOrdersApi.ts`, `fe/src/features/purchase-orders/components/{CreatePurchaseOrderModal.tsx,CreatePurchaseOrderModal.test.tsx,purchaseOrderLineUtils.ts}`, `fe/src/features/purchase-orders/detail/components/{EditPurchaseOrderDraftModal,PurchaseOrderDraftActions,CancelPurchaseOrderModal,ClosePurchaseOrderRemainderModal,PurchaseOrderProgressTable}.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderProgressTable.test.tsx`, `fe/src/features/purchase-orders/detail/components/receiving/modals/PurchaseEvidenceField.tsx`, `fe/src/features/purchase-orders/detail/PurchaseOrderDraftActions.test.tsx`, `fe/src/shared/ui/Dialog.tsx`, `fe/context.md`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Validation:** 68 purchase-order Vitest tests and `tsc --noEmit` passed; ESLint on the changed files reports warnings only, and the feature folder keeps its 9 existing errors outside the changed lines. The full suite has 10 failing tests in 7 unrelated files (inventory, issue requests, lots, warehouse access, RR editor, return workflows, supplier returns); the same files fail with the original `Dialog.tsx`. Browser check on a local scratch backend and database, desktop and 375px: price required and saved, draft price prefilled, draft and issued cancel, RR freed for a new PO, partial and full short closure, date prefill, wrapped dialog titles, Upload picker, new status label, and Warehouse Staff without the Accountant actions. Not performed: `pnpm ui:check`/`ui:cleanup` (scripts absent in this checkout).

### 2026-11-14 — Area-unit (M2) display and rounding in UOM and replenishment screens; one PO line per RR line (UC-02–UC-04, UC-06, UC-09)

- **Work item:** Follow the BE change that makes M2 convert itself and round up to whole pieces:
  - **UOM catalogue (`features/uoms`)**: the form has a "Diện tích (mm²)" field with a positive-number check; it is read-only when editing. The list has a "Diện tích" column. Types carry `areaMm2`.
  - **Replenishment**: `approvedBaseQuantity` takes a round-up flag (round to 6 places, then up to a whole piece) and `roundsUpToWhole` decides when; the approval request and the approved total on `ReplenishmentDetailPage` use them. The "≈ N Viên" hint in `quantityConversions` shows the rounded piece count. The options and detail mappers carry `areaMm2` and `wholeBaseUnits`.
  - **PO**: `CreatePurchaseOrderModal` no longer offers "Tách dòng"/"Xóa dòng" and drops the "Dòng n/m" tag and the group total; the remaining quantity of an area line uses 6 decimals to match the BE limit. `EditPurchaseOrderDraftModal` drops "Tách dòng"; an older draft with two lines for one RR line cannot be saved until the extra line is removed. `suggestRemainingQtyForSplit` was deleted. The 13/11 split-line behaviour was removed on the user's decision; a first attempt that checked split lines in pieces was reverted.
- **Tool and model:** Claude Code (Claude Sonnet 5.5 and Opus 5.5).
- **Prompt summary:** Implement the FE part of the M2 plan; handle splitting one RR line across PO lines; compare in the RR entered unit; remove PO line splitting.
- **Result used:** The FE changes above with their tests.
- **Intervention:** Edited.
- **Human changes:** The user chose the not-exceed rule, then decided to remove PO line splitting and asked for the split code to be reverted.
- **Files affected:** `fe/src/features/uoms/{types.ts,components/UomFormModal.tsx,components/UomFormModal.test.tsx,list/UomsListPage.tsx}`, `fe/src/features/replenishments/{replenishmentTypes.ts,api/nativeReplenishmentMapping.ts,components/{replenishmentUtils.ts,replenishmentDecimal.test.ts,ReplenishmentProductTable.tsx,ReplenishmentDraftEditor.tsx},detail/ReplenishmentDetailPage.tsx}`, `fe/src/features/purchase-orders/components/{CreatePurchaseOrderModal.tsx,CreatePurchaseOrderModal.test.tsx,purchaseOrderLineUtils.ts}`, `fe/src/features/purchase-orders/detail/{components/EditPurchaseOrderDraftModal.tsx,PurchaseOrderDraftActions.test.tsx}`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`.
- **Validation:** `tsc --noEmit` is clean. The 63 purchase-order tests and the replenishment and UOM form tests pass. The full suite reports six failing tests (`IssueRequestsListPage` ×2, `LotTracePage`, `warehouseAccess` M-N04, `return-workflows/usability`, `MovementList`); the same six fail on a clean worktree of HEAD, so this change does not cause them. ESLint reports no new errors in the changed files. `DESIGN.md` was read and the changed screens reuse existing shared components and markup. Not performed: browser checks at 1440px and 390px, and `ui:check`/`ui:cleanup` with the ui-visual-test skill (the scripts and skill are absent, and there was no login for the local app). Two unrelated working-copy edits (`DESIGN.md`, `InspectionFormPage.tsx`) were present and left untouched.

### 2026-11-13 — Inbound & Procurement Spacing Standardization, Transparent Filter Bars, and Sub-Header Action Bar Alignment (UC-01–UC-08, UC-14–UC-16, UC-37, UC-45, UC-46)

- **Work item:** Standardize block spacing, filter styling, and action button placement across `/purchase-orders`, `/replenishments`, `/inspections`, `/receipts`, `/putaway-tasks`, `/custody-receipts`, and their inner create/detail pages per `fe/DESIGN.md`:
  - **Block Spacing & CSS Reset Fix**: Standardized page layouts on `PageContainer` (`space-y-6 p-6`), `gap-6` between major sections, `gap-4` inside cards/filters, and `gap-2` between buttons; removed redundant negative/manual margins (`-mb-2`, `mb-*`) inside `space-y-6` containers (`InboundProcessBar.tsx`, `ReplenishmentDetailPage.tsx`, `ReplenishmentSmartCards.tsx`, `PurchaseOrderDetailPage.tsx` and its tab tables, `OtherReceiptForm.tsx`, `SourceReceiptForm.tsx`, `PurchaseReceiptReview.tsx`); added unlayered `.space-y-6` / `.space-y-4` margin rules in `fe/src/index.css` so Ant Design v6 resets do not zero out vertical stack spacing.
  - **Inspections List (`/inspections`)**: Moved status `<Tabs>` below the search input and total counter; moved the search input, total counter, and action buttons (`Làm mới`, `Tiếp nhận hàng`) into a transparent toolbar row above the white table/tabs card.
  - **Transparent Filter Regions**: Removed white card wrappers (`bg-white`, `border-slate-200`, `<Card>`) from filter bars on `/custody-receipts` (`CustodyListPage.tsx`), `/receipts` (`ReceiptsListPage.tsx`), `/inspections` (`InspectionsListPage.tsx`), and `/purchase-orders` (`PurchaseOrdersListPage.tsx`).
  - **Sub-Header Action Button Alignment**: Removed `extra` action buttons from `<PageHeader>` across target list, create, and detail pages and placed them in a dedicated bar directly below `<PageHeader>` (or below the header card on `ReplenishmentDetailPage.tsx`):
    - Left side: Back navigation button (`Quay lại` / `Về danh sách` / `Quay lại danh sách`) with `variant="outline"` and `leftIcon={<ArrowLeftOutlined />}` on create/detail pages, or filter controls on list pages.
    - Right side: All remaining action buttons (`Tải lại` / `Làm mới`, `Tiếp nhận hàng`, `Tạo phiếu`, `Lập lệnh cất`, `Tạo đơn mua hàng`, `Mở phiếu nhập`, `PurchaseOrderDraftActions`, `Tạo phiếu kiểm hàng`, approval/submission actions, etc.).
- **Tool/model:** Antigravity AI.
- **Prompt summary:** Check and standardize spacing between blocks in `/purchase-orders`, `/replenishments`, `/receipts`, `/putaway-tasks`, `/custody-receipts` and inner pages; move tab filter in `/inspections` below the search bar; remove white background from filter regions; synchronize button positions below header (outline back button on left, other buttons on right); update `ai-log` and `rtm`.
- **Result used:** Updated 25 frontend source files across `custody`, `inspections`, `purchase-orders`, `putaway-tasks`, `receipts`, `replenishments`, `InboundProcessBar.tsx`, and `index.css`, plus `fe/docs/ai-log.md`, `fe/docs/rtm.md`, and `be/git_doc/change_logs.md`.
- **Intervention:** Adopted.
- **Human changes:** Directed block spacing audit, moving `/inspections` tabs below search, removing white backgrounds from filter regions, and standardizing sub-header button bar placement (left outline back button, right action buttons).
- **Files affected:** `fe/src/index.css`, `fe/src/shared/components/InboundProcessBar.tsx`, `fe/src/features/custody/list/CustodyListPage.tsx`, `fe/src/features/custody/detail/CustodyDetailPage.tsx`, `fe/src/features/inspections/list/InspectionsListPage.tsx`, `fe/src/features/inspections/detail/InspectionFormPage.tsx`, `fe/src/features/purchase-orders/list/PurchaseOrdersListPage.tsx`, `fe/src/features/purchase-orders/detail/PurchaseOrderDetailPage.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderDocumentsTable.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderProgressTable.tsx`, `fe/src/features/purchase-orders/detail/components/PurchaseOrderReceivingHistoryTab.tsx`, `fe/src/features/putaway-tasks/list/PutawayTasksListPage.tsx`, `fe/src/features/putaway-tasks/detail/PutawayTaskDetailPage.tsx`, `fe/src/features/receipts/list/ReceiptsListPage.tsx`, `fe/src/features/receipts/create/ReceiptCreatePage.tsx`, `fe/src/features/receipts/create/OtherReceiptForm.tsx`, `fe/src/features/receipts/create/SourceReceiptForm.tsx`, `fe/src/features/receipts/detail/ReceiptDetailPage.tsx`, `fe/src/features/receipts/detail/PurchaseReceiptReview.tsx`, `fe/src/features/receipts/detail/OtherReceiptDetail.tsx`, `fe/src/features/receipts/detail/SourceReceiptDetail.tsx`, `fe/src/features/replenishments/list/ReplenishmentsListPage.tsx`, `fe/src/features/replenishments/step/ReplenishmentCreatePage.tsx`, `fe/src/features/replenishments/detail/ReplenishmentDetailPage.tsx`, `fe/src/features/replenishments/detail/components/ReplenishmentSmartCards.tsx`, `fe/docs/ai-log.md`, `fe/docs/rtm.md`, `be/git_doc/change_logs.md`.
- **Validation:**
  - Performed: TypeScript typecheck (`pnpm --dir fe typecheck` / `tsc --noEmit`) passed with 0 errors. ESLint on modified TSX files passed with 0 errors (1 pre-existing warning in `PurchaseOrdersListPage.tsx`). Impeccable anti-pattern detector (`impeccable detect --json`) passed with `[]` (0 issues). Vitest (`vitest run --maxWorkers=1` across `custody`, `receipts`, `putaway-tasks`, `inspections`, `purchase-orders`, `replenishments`): 21/25 test files (138/143 tests) passed in the batch run (`CustodyListPage.test.tsx` 1/1, `CustodyDetailPage.test.tsx` 3/3, `ReceiptsListPage.test.tsx` 2/2, `ReceiptCreatePage.test.tsx` 4/4, `ReceiptDetailPage.test.tsx` 11/11, `PutawayTaskDetailPage.test.tsx` 3/3, `InspectionFormPage.test.tsx` 5/5, `PurchaseOrdersListPage.test.tsx` 5/5, `PurchaseOrderDetailPage.test.tsx` 8/8, `PurchaseOrderDraftActions.test.tsx` 9/9, `CreatePurchaseOrderModal.test.tsx` 4/4, `ReplenishmentsListPage.test.tsx` 6/6, `ReplenishmentCreatePage.test.tsx` 4/4, `ReplenishmentDetailPage.test.tsx` 13/13, `CreatePurchaseOrdersDialog.test.tsx` 2/2, `ReplenishmentProductSearch.test.tsx` 4/4, plus 5 store/mapper/hook unit test files), and `PutawayTasksListPage.test.tsx` passed 1/1 (25.1s) when run isolated with `--testTimeout=60000`.
  - Not performed: Three untouched replenishment component test files (`ReplenishmentDraftEditor.test.tsx`, `ReplenishmentProductTable.test.tsx`, `ReplenishmentSourceSelectModal.test.tsx`) timed out under the default jsdom timeout in the Phase 2 batch run (having passed sequentially in Phase 1) and were not re-run with elevated timeout. Whole-repo `pnpm lint` was not used as a gate due to 53 pre-existing errors in untouched modules. Live browser visual check (`pnpm ui:check`) was not run in this session.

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

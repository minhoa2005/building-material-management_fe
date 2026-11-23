# Proposal

## Why

Lecturer feedback (Nov 2026) asks stocktake plans to be organised by month/year and the count flow to be simple. Blind count, the resolution-plan round trip and the close reason were already removed on 22 Nov 2026; three gaps remain in the frontend.

## What Changes

- Show each plan period as "Tháng MM/YYYY" (Asia/Ho_Chi_Minh) in the plan list, the plan's slip table and the slip overview.
- Add a month/year filter to the plan list.
- Count screen: remove the mandatory "Lý do đếm lại" input; the frontend sends a default reason because the backend still requires `recountReason` on attempts after the first.
- No backend change, no new tests, no change to `frequency`/`startDate`.

Non-goals: changing the print count sheet (its blank counted cell is intentional and the unit already prints in the adjacent book-quantity cell); removing quality/owner tags or the blank "Ghi chú tình trạng" print column (they identify stock and carry hand-written condition notes); price/currency in stocktake (stocktake payloads carry no price); month filter on the slip list (it already has a cutoff date range).

## Capabilities

### New Capabilities
- `stocktake-period-display`: how stocktake periods are labelled and filtered by month/year, and how the count flow handles recount reasons.

### Modified Capabilities

## Impact

`frontend/src/features/stocktakes/` only: `plans/labels.tsx`, `plans/StocktakePlansPage.tsx`, `plans/components/PlanSlipsTable.tsx`, `components/StocktakeOverview.tsx`, `components/LineCountInput.tsx`, `components/CountTable.tsx`.

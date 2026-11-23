# Tasks

## 1. Period label and filter

- [x] 1.1 Add `periodLabel` to `plans/labels.tsx`; use it in `StocktakePlansPage`, `PlanSlipsTable`, `StocktakeOverview`. Verify: `pnpm typecheck`; UI shows "Tháng MM/YYYY".
- [x] 1.2 Add month/year filter (drawer field, tag, client-side filter with `limit: 100`) to `StocktakePlansPage`. Verify: typecheck, lint; browser check filter, tag removal, empty state.

## 2. Count flow

- [x] 2.1 Remove the typed recount reason: `CountTable` passes default reasons, `LineCountInput` drops the input. Verify: typecheck; browser: re-enter a counted line, saves without extra input.

## 3. Verification

- [x] 3.1 Run `pnpm lint`, `pnpm typecheck`, `pnpm ui:check`, and the existing stocktake tests; report failures. Visual check with agent-browser at 1440px.

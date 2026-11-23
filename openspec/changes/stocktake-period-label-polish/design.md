# Design

## Context

Plans are listed server-side (page, `limit` ≤ 100) with no month/year filter; backend must not change. `LineCountInput` already accepts `defaultReason`; the backend rejects attempts > 1 without `recountReason`.

## Goals / Non-Goals

**Goals:** label periods, filter plans by month, drop the reason input.
**Non-Goals:** backend filter, slip-list month filter, removing stock-kind tags, price/currency in stocktake.

## Decisions

- `periodLabel(iso)` in `plans/labels.tsx`, formatted with `Intl` in `Asia/Ho_Chi_Minh` (alternative: `toLocaleString` parsing, rejected as locale-fragile).
- Month filter: native `<input type="month">` wrapped by the shared `Input` in the existing drawer. When set, request `limit: 100, page 1`, filter on `nextDueAt` in the same timezone, paginate locally (a server page filtered on the client would hide matches).
- Recount reason: `CountTable` always passes a default (owner request → note or default text; otherwise "Thủ kho sửa số đếm"); `LineCountInput` loses its reason state and input.

## Risks / Trade-offs

- More than 100 plans would be truncated while the month filter is active → acceptable for current scale; documented, backend filter is the follow-up.

# Design

## Context

`GET /stocktakes/options` returns `stockedProductIdsByLocation` (product ids with stock rows per location). The backend requires every scoped location without book stock to be confirmed empty before reconcile, so the filter must act when the scope is built, not on the count screen.

## Goals / Non-Goals

**Goals:** smaller default scope. **Non-Goals:** backend change, plan areas, existing slips.

## Decisions

- A location is "stocked" when its entry in `stockedProductIdsByLocation` is non-empty; when the map is absent every location counts as stocked (backwards compatible).
- Only the quick-pick is filtered; the multi-select stays unrestricted so a user can still scope an empty location deliberately.

## Risks / Trade-offs

- A location outside the scope cannot receive "hàng phát hiện ngoài sổ" → user adds it by hand when needed.

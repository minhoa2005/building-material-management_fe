# Proposal

## Why

Choosing an area for a stocktake slip adds every active location of that area. Locations with no book stock then appear on the count screen and each must be confirmed empty before results can be sent (backend rule), which buries the few lines that need counting.

## What Changes

- The "Chọn nhanh theo khu" quick-pick adds only locations that currently hold stock (and are not locked by another slip).
- Locations without stock stay selectable by hand in the "Vị trí kiểm kho" field.
- The plan create form drops the "Khu vực kiểm" field (user decision 23 Nov 2026); the edit form shows it only for plans that already store areas.
- No backend change in this change; the backend rule that every scoped location be counted or confirmed empty is unchanged.

Non-goals: changing existing slips (scope is fixed once created); rejecting `areaCodes` in the API; hiding scoped empty locations on the count screen.

## Capabilities

### New Capabilities
- `stocktake-scope-selection`: how the stocktake form's area quick-pick chooses locations.

### Modified Capabilities

## Impact

`frontend/src/features/stocktakes/components/ScopeFields.tsx`, `plans/components/PlanFormFields.tsx`. Backend generation already keeps only stocked area bins (backend repository, same day).

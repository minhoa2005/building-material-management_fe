# Tasks

## 1. Quick-pick

- [x] 1.1 In `ScopeFields.tsx` make the area quick-pick (add, label count, disabled state, helper text) consider only stocked, unlocked locations. Verify: `pnpm typecheck`, eslint on the file, existing stocktake tests pass.
- [ ] 1.2 Check in the browser (read-only) that the create form quick-pick for the custody area adds only the stocked location. Verify: screenshot/snapshot evidence.
  - Partially verified (read-only, K-GACH-02): `+ STAGING (1)` added exactly one location and `+ CUSTODY (0)` was disabled while its locations stayed selectable by hand. The custody area of K-GACH-01 was locked by the open slip, so the exact scenario (DM01 with AP6602) is not verified; re-check after that slip is cancelled.

## 2. Plan form without area field

- [x] 2.1 `ScopeFields` gets an `areaCodes` prop; `PlanFormFields` passes it only for a plan that stores areas; validation message without the field is "Chọn ít nhất một vị trí". Verify: typecheck, eslint, `ui:check`, stocktake tests (68/68).
- [x] 2.2 Browser check (read-only): create form has no area field and shows "Chọn ít nhất một vị trí" when emptied.
  - Not verified: edit form with/without areas — every plan in the shared database is ENDED and not editable; creating an editable plan needs a write.

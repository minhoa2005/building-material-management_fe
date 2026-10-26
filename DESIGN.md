# WMSD Frontend Design Rules

## 1. Scope and sources

Apply these rules when creating, changing, or reviewing frontend screens, components, and interactions. All application roles share one design system; roles change available tasks and information, not the visual language.

- Follow [project instructions](../AGENTS.md) and [UI rules](../.agents/rules/ui-design.md).
- Use [DOMAIN.md](../DOMAIN.md) for business boundaries, terminology, and segregation of duties. Consult the relevant requirements in [docs_bach](../docs_bach/docs/) before designing a workflow.
- Use [actor specifications](docs/actors/) for screen details and [route configuration](src/app/routes.config.ts) for existing navigation.
- Actor documents and existing routes can contain legacy requirements. They do not authorize expanding the current domain scope. Report conflicts before implementing the affected behavior; do not silently turn existing inconsistencies into new rules.
- This document defines design requirements, not proof that every existing screen complies. It does not grant permissions or replace backend authorization.

## 2. Shared components and architecture

- Inspect `src/shared/` and the current feature's components before creating UI. Read component props and reuse the closest existing pattern.
- Import UI controls from `@shared/ui`, including `Button`, `Input`, `Select`, `Table`, `Dialog`, and `Checkbox`. Do not use raw HTML form controls/tables or direct `antd` imports in features or screens.
- Use `PageContainer`, `PageHeader`, and `SectionCard` when appropriate. Use semantic HTML for layout and content where a shared control is not required.
- If an Ant Design component is missing from the shared API, expose a suitable shared wrapper instead of importing it into a feature. Ask before changing an existing shared component's props API.
- Keep single-feature components in that feature. Put genuinely cross-feature components in `src/shared/`; do not build speculative abstractions.
- Follow `app → features → shared → config`. Cross-feature imports use `@features/<name>` public exports, not internal paths.
- Page/container components orchestrate API calls. Keep transient form, drawer, and selection state local; use RTK Query for server state. Global error middleware handles API query failures.
- Keep component files below 1,000 lines, targeting fewer than 300. Split by actual responsibility, not arbitrary file count.

## 3. Layout and hierarchy

- Page roots, sections, cards, toolbars, and tables occupy the full available content width. The baseline page layout is `w-full min-w-0 space-y-6 p-6`, already provided by `PageContainer`.
- Do not apply `max-w-*` or centered `mx-auto` constraints to page roots, sections, cards, or tables. Only an inner form field group may have a readable width limit; keep it left-aligned.
- Use the 4/8px spacing grid: at least 24px between sections and for page/card padding, and at least 16px between form fields. Use theme spacing or standard Tailwind spacing utilities rather than arbitrary pixel values.
- Group related information with whitespace and headings before adding borders or nested cards.
- Make the page title, current context, and next action obvious. Allow one primary action per section; use secondary, text, or overflow actions for the rest.
- Use the configured font and typography tokens. Limit a page to four font sizes, use line-height of at least 1.5 for readable content, and establish hierarchy through size and weight rather than extra colors.
- Use drawers, dialogs, tabs, or expandable details for secondary information. Use the existing `step/` pattern for genuinely sequential tasks.

## 4. Color, icons, and styling

- Preserve the 60–30–10 balance: approximately 60% neutral surfaces, 30% brand emphasis, and 10% contextual status emphasis. This is a hierarchy guide, not a requirement to fill large areas with saturated color.
- The brand primary is `COLORS.brand.primary` (`#11025e`). Define colors in [colors.ts](src/config/colors.ts) and [theme.ts](src/config/theme.ts); consume existing tokens and mapped theme classes.
- Use one contextual status color per screen state, alongside brand and neutrals. Keep other statuses neutral with explicit text; never recolor an error as success to satisfy the palette rule.
- Do not introduce component-level hex/rgb/hsl literals, arbitrary Tailwind colors, or unrelated raw palette classes.
- Use only `@ant-design/icons`. Do not introduce another icon library, emoji icons, hand-written SVG icons, or raster icons.
- Tailwind handles layout and spacing. Shared components and theme component tokens handle control appearance; avoid per-screen overrides of Ant Design internals.
- Status must be understandable without color. Pair it with a readable label and, where useful, an icon.

## 5. Screen patterns

### List screens

1. Show a page heading and the main permitted action.
2. Place `SearchFilterInput` on the right of the toolbar. Open `AdvancedSearchDrawer` from the right for additional filters.
3. Display active filters as removable `Tag` components below the search bar, with a clear reset action when applicable.
4. Render a full-width shared `Table` or `DataTable`, followed by its pagination behavior.

- Keep at most seven visible columns. Move secondary data into row expansion or a detail drawer/page; never hide operationally essential identifiers without an accessible detail view.
- Right-align numeric values and show units. Keep identifiers, status labels, and action placement consistent across lists.
- If a row has more than two actions, use an overflow dropdown. Do not rely solely on clicking the row; provide a discoverable detail link or button.
- Support table-local horizontal scrolling with the shared table's `scroll` prop, normally `x: 'max-content'`. At 1440px, simplify columns so the default table fits without horizontal scrolling.
- Search, filters, sorting, and pagination must work together; reset or clamp the page when filtering makes the current page invalid.

### Forms and multi-step flows

- Use persistent field labels, explicit required markers, relevant units, and validation next to the affected field. Placeholders are not labels.
- Group fields by task. Use two columns at widths of at least 1024px where reading order remains clear; use one column on mobile.
- Preserve entered values after validation or request failures. Distinguish saving a draft from submitting, approving, or posting.
- Show pending feedback and prevent duplicate submission. Show success only after the server confirms it; UI button disabling is not a substitute for server idempotency.
- Before an irreversible or stock-affecting action, show the affected document, quantity/scope, and consequence in a confirmation dialog.

### Detail and approval screens

- Show document identity, status, warehouse/context, and allowed next actions before secondary metadata.
- Present quantities, lot/tone/calibre, attachments, and history where they support the decision. Keep posted documents read-only; corrections follow the approved reversal/adjustment workflow.
- Explain why an action is unavailable because of workflow state or segregation of duties. Hide actions the user is not authorized to perform; never expose them merely because the user can view the document.

## 6. Role-aware design

The following are domain responsibilities and UX priorities, not an exhaustive permission matrix. Validate route access, action permissions, document state, and warehouse scope against the current server contract.

### Store Owner (`owner`)

- Prioritize pending approvals, inventory exceptions, and operational summaries.
- Approval views must expose the request, supporting evidence, consequences, and decision history.
- Respect `Creator_User_ID !== Approver_User_ID`, including when the creator also holds the Owner role.
- Support the Owner's stocktake and Clear Difference responsibilities. Do not add approval steps to routine movements between bins in the same warehouse.

### Warehouse Staff (`warehouse`)

- Prioritize receiving, put-away, picking, staging, PGI, internal movement, stocktake, and damaged-goods isolation.
- Keep the assigned warehouse and exact product/lot/tone/calibre/bin context visible during physical operations. Enforce assigned-warehouse scope on the server as well as in the UI.
- Blind-count screens must not reveal book quantities or variance before the permitted reconciliation stage.
- Make immediate quarantine distinct from approval of disposal. Warehouse Staff must not independently approve destruction or liquidation.
- Inter-warehouse receipt must be confirmed independently of the user who confirmed dispatch.

### Sales Staff (`sales`)

- Prioritize available stock by lot/tone and Warehouse Issue Requests linked to external order references.
- Support customer return requests and tracking; separate these requests from physical inspection and acceptance decisions.
- Do not offer physical receipt/issue confirmation or quality-classification actions to Sales Staff.
- WMSD is not a POS: do not add commercial sales orders, pricing/discount workflows, cashier functions, or invoices.

### Accountant (`accountant`)

- Prioritize purchase orders created from approved replenishment needs, supplier agreements/acknowledgements, and external-document reconciliation.
- Keep physical stock and receipt data read-only where used for reconciliation.
- Do not give Accountant independent replenishment-demand creation or inventory-discrepancy approval duties.
- Record external financial references rather than implementing accounts receivable/payable, general-ledger accounting, or refund calculation/approval/payment inside WMSD.

### Administrator (`admin`)

- Prioritize accounts, role/permission configuration, and technical settings. Clearly distinguish account status from role membership and effective permissions.
- Confirm sensitive account and permission changes and explain their scope.
- Administrative access must not be treated as automatic authority to execute warehouse business transactions or alter audit history.

### Shared permission behavior

- Keep sidebar visibility, direct-route access, and action availability consistent. Unauthorized direct navigation must show the forbidden state rather than protected content.
- Prefer one shared screen with permission-aware actions over separate copies for each role.
- Frontend checks are UX safeguards only. The backend remains responsible for authorization, warehouse scope, segregation of duties, and valid state transitions.

## 7. Domain data and terminology

- Use **Warehouse Staff**, **Warehouse Issue Request**, **Put-away Task**, and **Picking Task** in English domain terminology. Preserve existing technical identifiers where required by an API; do not rename contracts as a cosmetic change.
- Distinguish On-hand, Available, Reserved, In-Transit, and Custody. Custody is not owned or available stock; put-away and picking are not additional stock receipts/issues.
- Never merge stock lines in a way that loses product, lot, tone, calibre, quality, or bin identity. Do not silently substitute or mix incompatible lots.
- Display box/piece quantities with their units and derive square metres from configured product conversion factors. Never hardcode a conversion ratio or present area as an independently editable stock balance.
- MISA is an external reference workflow in the baseline, not a live API integration. Do not imply automatic synchronization or payment processing.

## 8. States, accessibility, and responsive behavior

- Every data region needs explicit loading, empty, error, and populated states using shared loaders/skeleton patterns, `Empty`/`EmptyState`, and `Alert`/`Result` as appropriate.
- Distinguish an empty dataset from no filter matches. Offer a relevant next step, such as clearing filters or creating a permitted record.
- Keep local error context useful without duplicating global error notifications. Allow retry only when safe, and do not blindly retry a stock-posting action with an uncertain result.
- Ensure keyboard operation, visible focus, associated labels, accessible names for icon-only buttons, and correct focus return after closing overlays.
- Maintain readable contrast; do not use color alone for errors, required fields, or status. Respect reduced-motion preferences.
- At widths of 768px or less, stack content into one column and make primary buttons full-width. Keep horizontal scrolling inside the table, never on the page body.
- Test desktop at 1440px and mobile at 390px. Overlays must fit the viewport and keep their actions reachable.
- Write user-facing copy consistently with the existing Vietnamese interface. Write code, comments, and developer documentation in English.

## 9. Acceptance checklist

For implementation work:

- [ ] Confirm the target actor, primary task, domain scope, and permitted state transitions.
- [ ] Reuse shared components and existing tokens; preserve full-width layout and the search/filter pattern.
- [ ] Verify loading, empty, error, pending, success, and forbidden behavior where applicable.
- [ ] Check keyboard navigation, validation, destructive confirmations, and responsive layout.
- [ ] Run `pnpm lint`, `pnpm typecheck`, `pnpm ui:check`, and relevant tests from `frontend/`; report failures rather than claiming compliance.
- [ ] Review state placement and render behavior. Add memoization only for a demonstrated need.
- [ ] After changes to `src/**/*.tsx`, run the [ui-visual-test skill](../.agents/skills/ui-visual-test/SKILL.md), unless explicitly requested with `--no-visual`. Exercise the main flow with an allowed role and verify denial for an unauthorized role.
- [ ] Close the browser and run `pnpm ui:cleanup` after visual testing.

For documentation-only changes, verify referenced paths, consistency with source rules, and the diff. No browser run is required when runtime UI files are unchanged.

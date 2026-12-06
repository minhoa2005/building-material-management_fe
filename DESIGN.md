# WMSD Frontend Design Rules

## 1. Scope and sources

Apply these rules when creating, changing, or reviewing frontend screens, components, and interactions. All application roles share one design system; roles change available tasks and information, not the visual language.

- Follow [project instructions](../AGENTS.md) and [UI rules](../.agents/rules/ui-design.md).
- Use [DOMAIN.md](../DOMAIN.md) for business boundaries, terminology, and segregation of duties. Consult the relevant requirements in [docs_bach](../docs_bach/docs/) before designing a workflow.
- Use [actor specifications](docs/actors/) for screen details and [route configuration](src/app/routes.config.ts) for existing navigation.
- Actor documents and existing routes can contain legacy requirements. They do not authorize expanding the current domain scope. Report conflicts before implementing the affected behavior; do not silently turn existing inconsistencies into new rules.
- Known deviations in the existing code (new work must not add to them; fix them when touching the affected code):
  - Arbitrary font sizes such as `text-[10px]` and `text-[11px]` are widespread. The base font size differs between `theme.ts` (14px) and `index.css` (13.5px). The `theme.ts` radius (10px) differs from the `--radius-md` token (6px).
  - Hex literals remain in many `.tsx` files and in `theme.ts` table tokens.
  - These pairs fail the contrast minimums: `text.muted` on white or `bg.app`, the input placeholder, `status.success` and `status.warning` text on their backgrounds, the input border (`#d0d4e4`) on white, and the pill text.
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

- Page roots, sections, cards, toolbars, and tables occupy the full available content width. The baseline page layout is `w-full min-w-0 space-y-4 p-4 md:space-y-6 md:p-6`, already provided by `PageContainer` (24px on desktop, 16px on mobile `<= 767px` to preserve usable horizontal space at 390px, matching `workspace.css`).
- Do not apply `max-w-*` or centered `mx-auto` constraints to page roots, sections, cards, or tables. Only an inner form field group may have a readable width limit; keep it left-aligned.
- Use the 4/8px spacing grid. Use theme spacing or standard Tailwind spacing utilities rather than arbitrary pixel values (`p-[13px]`, `gap-[10px]`). Use these gaps:

  | Context | Gap | Tailwind |
  | --- | --- | --- |
  | Between sections; page and card padding | 24px desktop / 16px mobile | `space-y-4 md:space-y-6`, `p-4 md:p-6` |
  | Between form fields | at least 16px | `gap-4` |
  | Label to field; icon to text | 4–8px | `gap-1`, `gap-2` |
  | Adjacent buttons; toolbar items; filter tags | 8px | `gap-2` |

- Control heights come from the theme: 32px (compact, table rows and toolbars), 40px (default), 48px (large). Primary buttons on mobile are at least 40px high.
- Radii follow a 4px ladder and the concentric rule (inner radius = outer radius minus the padding between them, never below 4): `--radius-xs` 4px (tags, checkboxes), `--radius-md` 8px (Button, Input, Select, up to 40px high), `--radius-lg` 12px (48px controls and items nested in a card), `--radius-xl` 16px (Card, panel, table container), `--radius-2xl` 20px (Modal, Drawer). Button, Input, and Select share one token. Supporting browsers draw these corners as continuous curves (`corner-shape: squircle`); circles and pills keep plain radii.
- Modal and drawer widths use the `--size-modal-*` and `--size-drawer-width` tokens, not ad hoc pixel widths.
- Group related information with whitespace and headings before adding borders or nested cards.
- Make the page title, current context, and next action obvious. Allow one primary action per section; use secondary, text, or overflow actions for the rest.

### Typography

- Use Inter through the configured `fontFamily` (`src/config/theme.ts`). Use only the `--font-size-*` tokens in `src/index.css`; do not write `text-[Npx]` or other arbitrary font sizes. If a needed size is missing, ask to add a token.
- Assign sizes by role, and keep the base size identical in `theme.ts` and `index.css`:

  | Role | Token | Size |
  | --- | --- | --- |
  | Page title | `2xl` | 24px |
  | Module or section title | `xl` | 18px |
  | Card or modal title | `lg` | 16px |
  | Body, table cells, inputs | `md` | 14px |
  | Form labels, captions, badges | `sm` | 12px |

- Limit a page to four font sizes. Establish hierarchy through size and weight, not extra colors. Use weights 400, 500, 600, and 700 only.
- Minimum size for operational data (codes, quantities, lot/tone/calibre, statuses) is 12px. `xs` (11px) is allowed only for secondary metadata such as timestamps. Do not use 9–10px text.
- Line-height is unitless: at least 1.5 for body and form text, at least 1.4 for dense table cells, 1.2–1.3 for headings.
- Numeric columns and quantities use tabular figures (`tabular-nums`) so digits align.
- Use drawers, dialogs, tabs, or expandable details for secondary information. Use the existing `step/` pattern for genuinely sequential tasks.

## 4. Color, icons, and styling

- Preserve the 60–30–10 balance: approximately 60% neutral surfaces, 30% brand emphasis, and 10% contextual status emphasis. This is a hierarchy guide, not a requirement to fill large areas with saturated color.
- The brand primary is `COLORS.brand.primary` (`#11025e`). Define colors in [colors.ts](src/config/colors.ts) and [theme.ts](src/config/theme.ts); consume existing tokens and mapped theme classes.
- Use one contextual status color per screen state, alongside brand and neutrals. Keep other statuses neutral with explicit text; never recolor an error as success to satisfy the palette rule.
- Do not introduce component-level hex/rgb/hsl literals, arbitrary Tailwind colors, or unrelated raw palette classes. This also applies to `theme.ts`: reference `COLORS`, not copied hex values.
- Assign text colors by role: `text.main` for content, `text.secondary` for labels and supporting text, `text.muted` only for non-essential metadata. Do not use `text.muted` for placeholders, table headers, or any text a user needs to complete a task unless its contrast meets the minimums below.
- Status colors are `success`, `warning`, `danger`, and `info`. Use each only with its own text/background/border set from `COLORS.status`. Use `neutral` for values that carry no status.
- Meet WCAG 2.2 AA contrast:
  - Text up to 18px (or 14px bold): at least 4.5:1 against its background.
  - Large text (18px and above, or 14px and above bold): at least 3:1.
  - UI components that identify a control or state (input borders, icons, focus rings, chart marks): at least 3:1 against adjacent colors. Disabled controls are exempt.
  - Decorative dividers may use lower contrast, but must not be the only boundary of an input.
- When adding or changing a color token, check each text/background pair against these minimums and record any pair that does not pass as a known deviation instead of reusing it silently.
- Dark mode: `getAntdTheme` accepts a dark mode, but `COLORS` defines light values only. Treat light mode as the only supported theme until a dark palette is added to `colors.ts`.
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
- Keep the final note/field block at least 16px above the form action row (`space-y-4` or an equivalent tokenized gap). Keep the action row visually distinct from the note and field content; adjacent buttons still use the 8px button gap.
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
- Respect `Creator_User_ID !== Approver_User_ID`, including when the creator also holds the Owner role. Exception confirmed by the user on 16 November 2026: opening stock is Owner-only and the Owner may confirm their own draft, once per warehouse. This exception does not apply to other workflows.
- Support the Owner's stocktake and Clear Difference responsibilities. Do not add approval steps to routine movements between bins in the same warehouse.

### Warehouse Staff (`warehouse`)

- Prioritize receiving, put-away, picking, staging, PGI, internal movement, stocktake, and damaged-goods isolation.
- Keep the assigned warehouse and exact product/lot/tone/calibre/bin context visible during physical operations. Enforce assigned-warehouse scope on the server as well as in the UI.
- Stocktake count screens show the frozen book quantity and its unit while counting (blind count was removed on 22 November 2026 by user decision). Every quantity carries its unit and every price its currency.
- Make immediate quarantine distinct from approval of disposal. Warehouse Staff must not independently approve destruction or liquidation.
- Inter-warehouse receipt must be confirmed independently of the user who confirmed dispatch.

### Sales Staff (`sales`)

- Prioritize scheduled Customer Purchase Requests (formerly Sales Orders) and standalone SALE requests that carry an external order reference. Keep the source and delivery progress visible.
- Support Customer Returns from posted Goods Issues with the actual source lot and remaining allowance. Keep return requests separate from Warehouse inspection and Sales acceptance decisions.
- Do not offer Warehouse picking/posting or quality-classification actions to Sales Staff. Allow customer-receipt confirmation and return decisions only when the current server capability permits them.
- WMSD remains non-POS: Customer Purchase Requests support fulfillment scheduling. Do not add cashier, discount, invoice, or payment-processing flows.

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
- MISA/external order codes are human-entered references, not a live API integration. Do not imply automatic synchronization or payment processing.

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
- [ ] Check typography (token sizes by role, minimum 12px for operational data, line-height), color (tokens only, contrast minimums), and spacing (gap table, 4/8px grid) against sections 3 and 4.
- [ ] Verify loading, empty, error, pending, success, and forbidden behavior where applicable.
- [ ] Check keyboard navigation, validation, destructive confirmations, and responsive layout.
- [ ] Run `pnpm lint`, `pnpm typecheck`, `pnpm ui:check`, and relevant tests from `frontend/`; report failures rather than claiming compliance.
- [ ] Review state placement and render behavior. Add memoization only for a demonstrated need.
- [ ] After changes to `src/**/*.tsx`, run the [ui-visual-test skill](../.agents/skills/ui-visual-test/SKILL.md), unless explicitly requested with `--no-visual`. Exercise the main flow with an allowed role and verify denial for an unauthorized role.
- [ ] Close the browser and run `pnpm ui:cleanup` after visual testing.

For documentation-only changes, verify referenced paths, consistency with source rules, and the diff. No browser run is required when runtime UI files are unchanged.

# Frontend agent instructions

Before analyzing, planning, or changing the frontend, read [context.md](context.md) in full. Use the shared business rules and relevant use case cards as the basis for implementation. The context describes both existing and proposed functionality, so check the current source code before drawing conclusions or making changes.

When changing APIs, permissions, data, or business rules that affect the backend, also read the [backend context](../building-material-management/context.md) and keep the frontend–backend contract consistent. Preserve roles, warehouse scope, versions, evidence, and document milestones. The UI only supports access control; the backend remains responsible for authorization decisions.

Before creating, changing, or reviewing any frontend screen, component, style, or theme token, read [DESIGN.md](DESIGN.md) in full and follow it. Its rules on shared components, layout, spacing, typography, color, accessibility, and role-aware design are mandatory, not suggestions. Do not introduce arbitrary font sizes, hex/rgb/hsl literals, or arbitrary spacing values. If a task or existing code conflicts with DESIGN.md, report the conflict and ask the user before deviating; do not silently override it. Before finishing UI work, go through the acceptance checklist in DESIGN.md section 9 and report any item you could not verify.

## Folder architecture

Frontend: React + TypeScript on Vite, Ant Design, Redux Toolkit (RTK Query for API calls), React Router, Tailwind, three.js for the 3D warehouse. Tests use Vitest (jsdom) with MSW. The paired backend is a separate repository (`../be` in this workspace).

```
src/
  main.tsx              Entry: mounts <App/>
  index.css, workspace.css  Global styles and theme tokens (see DESIGN.md)
  app/                  App shell: App.tsx, router.tsx, routes.config.ts, routeAccess.ts (route permissions),
                        store.ts (Redux store), MainLayout/AuthLayout, AppHeader, AppSidebar, role and
                        warehouse navigation, uiSlice, pages/ (Forbidden, NotFound)
  config/               Branding, colors, theme, sales visibility switches
  features/<domain>/    One folder per business area (purchase-orders, receipts, receiving, inspections,
                        goods-issues, sales-execution, transfers, location-moves, stocktakes,
                        replenishments, return-workflows, custody, opening-stock, warehouse-stock,
                        warehouse-3d, accounts, roles, system-admin, ...). Common layout:
                          api.ts or api/      RTK Query endpoints for the domain
                          list/ detail/ step/ list page, detail page, create/edit wizard
                          create/             create page where it is not a wizard
                          components/         components used only by this feature
                          live/               newer screens wired to the native backend API
                          types.ts, index.ts  domain types and the public exports of the feature
                          *Store.ts           local mock/demo stores (older features)
                        Keep frontend tests in the root test/ folder, mirroring src/ subdirectories.
  shared/
    api/                Cross-feature API slices (document commands, warehouse locations, response envelope)
    components/         Shared business components (PageContainer, PageHeader, SectionCard, MovementList, ...)
    ui/                 Shared UI primitives
    hooks/              Shared hooks (useCurrentRole, useRetryableCommand, useDebounce, ...)
    lib/                apiClient, auth session/token, csrf, decimal and unit quantity, format, excel, download

test/                   Frontend tests, Vitest and Jest setup, MSW server and handlers
mocks/                  Design mockups
openspec/               Spec-driven change proposals (changes/, config.yaml)
docs/                   SDLC/process documents (test plan, threat model, RTM, release checklist, AI log)
public/, nginx/         Static assets and the nginx config used by the Docker image
```

Put a screen in the feature that owns its business area; move code to `shared/` only when a second feature needs it. Reuse `shared/components`, `shared/ui` and `shared/lib` before writing new helpers, and follow the layout already used inside the feature folder you change.

Before starting code changes, pull the latest `main` into the current working branch. Check the repository status first and preserve existing changes; if pulling would risk overwriting work or cannot be completed safely, explain the blocker and ask the user how to proceed.

When documentation changes, record the changes in the [documentation changelog](../building-material-management/git_doc/change_logs.md).

Run only the tests related to the parts added or changed in the task: the changed files, their direct tests and any test covering the changed contract. Do not run the full suite unless the user asks or the change touches shared code. Report which tests were run and which were skipped.

After completing a feature, suggest that the user push the code. Do not automatically commit or push.

## Test classification and workflow priority

Create new test files only when the user explicitly requests them. The following rules apply when working on tests or test reports.

- **Unit test (Report 5.1):** exercise a named backend function directly. Set up its inputs inside the case, isolate external dependencies, and assert the return value, error or intended side effect. Record the function and its report module. Track frontend presentation and component checks separately from the UT count.
- **Integration test (Report 5.2):** exercise a business workflow across collaborating modules or services and persistence. Identify the feature, actors and starting state. Follow the commands in business order and verify persisted transitions and the final business outcome.
- **System test (Report 5.3 FR):** exercise a complete workflow through the running application’s public entry point using the actual application and an isolated database. Verify the result as the relevant actor can observe it. Record whether execution used the UI or HTTP API. Scenarios that specify UI interactions require UI evidence.
- For every feature, implement and run the main successful business workflow first. Then cover alternate paths, permissions, validation, boundary conditions and retries. For HieuDT’s warehouse scope, BF04 (inter-warehouse transfer) is the only main workflow. Prioritize its end-to-end success case. BF03 (intra-warehouse relocation) is a supporting workflow with its own success and exception cases.
- Use the report’s module or feature name when one exists. Count individual business cases once at their actual test level. Grouping functions and setup are not additional cases.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Commands, layering rules, style, the 3-color UI rule, and testing conventions live in AGENTS.md — follow it:

@AGENTS.md

## Architecture

- **Routes are data.** `src/app/routes.config.ts` is the single list of pages: path, lazy import (owner pages import their screen file directly, e.g. `@features/owner/screens/products/list/ProductListPage`, so each page gets its own chunk; other features use their `index.ts`), `meta.allowedRoles`, and `meta.sidebar`. `router.tsx` maps it into `MainLayout` children wrapped in `ProtectedRoute`; `MainLayout` builds the sidebar from the same `meta.sidebar` entries. Adding a page = export it from the feature + add one entry here. `/login` is the only route outside this list (under `AuthLayout`).
- **Auth is mocked client-side.** `LoginPage` writes a fake token via `setAccessToken` (`claim_access_token` in localStorage) and the user/role as JSON under `tile_erp_user`. `ProtectedRoute` reads the role from `tile_erp_user` and **defaults to `admin`** when it's missing. Roles in use: `admin`, `manager`, `sales`, `warehouse`, `accountant`.
- **API layer.** One RTK Query `baseApi` (`src/shared/lib/apiClient.ts`) attaches Bearer token + `X-CSRF-Token` (from the `csrf_token` cookie). Features add endpoints with `baseApi.injectEndpoints` (see `features/orders/api/ordersApi.ts`); `unwrapResult` handles backends that wrap payloads in `{ result }`. Rejected queries show a toast globally via `app/errorMiddleware.ts` — don't add per-call error toasts.
- **Only `orders` hits the API.** `owner` and `accounts` render from local `mockData.ts`.
- **Env.** `src/app/env.ts` throws at import if `VITE_API_URL` is unset; Vitest injects it in `vite.config.ts`.
- **Theme.** Colors/tokens come from `src/config/` (`COLORS`, `theme.ts`) and Tailwind tokens in `src/index.css` (`bg-bg-app`, `text-text-main`, …). `uiSlice` (theme mode) exists but is not registered in `store.ts`.
- **Pre-built components only (No default/native HTML elements):** Always import UI elements from `@shared/ui` (`<Button>`, `<Input>`, `<Select>`, `<Table>`, `<Dialog>`, `<Card>`, `<Tag>`, `<SearchFilterInput>`, `<AdvancedSearchDrawer>`). Never use native HTML `<button>`, `<input>`, `<select>`, `<table>`, etc. directly in features/screens. Never import directly from `antd` in features.

## Gotchas

- `pnpm test` currently exits 1: there are no `*.test.*` files yet.
- The `@test` alias differs: `vite.config.ts` points to `src/test` (missing), tsconfig falls back to `test/`. `test/setup.ts` imports `@test/msw/server`, so the first real test run will fail to resolve it until the vite alias points to `test`.
- `openspec/` is an OpenSpec (spec-driven) workspace; no specs are written yet.

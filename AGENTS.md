# Repository Guidelines

## Project Structure & Module Organization

This is a React 19, TypeScript, and Vite frontend using Redux Toolkit, Ant Design, and Tailwind CSS.

- `src/app/`: routing, layouts, store, authentication wiring, and error handling.
- `src/features/`: business modules (`auth`, `orders`, `owner`, `roles`); expose public APIs through `index.ts`.
- `src/shared/`: reusable UI wrappers, components, hooks, and utilities.
- `src/config/`: branding, colors, and theme tokens.
- `src/index.css`: global styles; `dist/` contains generated build output.
- Tests live beside source files. `test/setup.ts` initializes tests; `src/test/msw/` and `mocks/` provide mock API support.

Keep imports flowing `app → features → shared → config`. Access other features through their public exports. Use `@shared/ui` wrappers instead of importing Ant Design directly into features; keep API orchestration in pages or containers.

## Build, Test, and Development Commands

- `pnpm install`: install dependencies using the existing lockfile.
- `pnpm dev`: start the Vite development server.
- `pnpm build`: type-check and create the production build in `dist/`.
- `pnpm preview`: serve the production build locally.
- `pnpm typecheck`: run strict TypeScript checks without emitting files.
- `pnpm lint`: run ESLint, including TypeScript and React Hooks rules.
- `pnpm test`: run the Vitest suite once.
- `pnpm test src/shared/lib/format.test.ts`: run a focused test file.

## Coding Style & Naming Conventions

Match existing two-space indentation, single quotes, and semicolons. Use PascalCase for component files, camelCase for utilities, and `use` prefixes for hooks. Prefer configured aliases such as `@shared/*` and `@features/*`. TypeScript is strict; prefix deliberately unused parameters with `_`. No dedicated formatter is configured. Reuse existing utilities before adding abstractions or dependencies.

## Testing Guidelines

Use Vitest with jsdom, React Testing Library, and MSW. Name colocated tests `*.test.ts` or `*.test.tsx`. Cover changed behavior and regression cases; mock network requests through MSW, whose setup rejects unhandled requests. No numeric coverage threshold is configured. Run tests, lint, and type-check before submitting.

## Commit & Pull Request Guidelines

History uses short subjects with occasional prefixes such as `chore:`; no consistent mandatory format exists. Write concise, descriptive commit subjects. PRs should explain the change, link relevant issues, list validation performed, and include screenshots for visible UI changes.

## Configuration & Security

Copy `.env.example` to `.env` for local configuration. Keep `.env` untracked. Treat `VITE_*` values as public browser configuration; never store secrets in them.

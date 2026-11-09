# AI Assistance Log

**Status:** Approved project baseline — 2026-11-09. Entries in this file are for FE work only; BE maintains its own log in `be/docs/ai-log.md`.

## When to log

Add an entry when AI makes a material contribution to code, tests, requirements/design analysis, business rules, security analysis, or project documentation. Routine lookup, brainstorming that is not used, and minor wording/formatting assistance do not require an entry.

## What to record

Use a concise, sanitized summary. Do not store a full conversation transcript. Never include Sensitive or Secret information; only Public or Internal information may be submitted to an AI tool.

Each entry records the date, work item, tool/model when known, prompt summary, result used, intervention label, human changes, affected files, and validation performed. The author records validation accurately, including checks not run and their reason.

Use one intervention label:

- **Adopted** — used the AI output with no material change.
- **Edited** — used it after limited changes.
- **Rewritten** — used it as a starting point but substantially changed it.
- **Rejected** — did not use the output.

## Entry template

```text
Date:
Work item / change:
Tool and model (if known):
Prompt summary (sanitized):
Result used:
Intervention: Adopted | Edited | Rewritten | Rejected
Human changes / reason for rejection:
Files affected:
Validation performed / not performed:
```

## Log entries

### 2026-11-09 — Governance documents and FE coverage gate

- **Work item:** Finalize the approved WMSD governance-document rules and add changed-line coverage CI.
- **Tool/model:** Codex AI (GPT-6 family; exact variant not surfaced).
- **Prompt summary:** Create paired governance documents, then apply the decisions made with the user; require 80% coverage on changed application-source lines using LCOV and diff-cover.
- **Result used:** Updated the FE governance documents and FE Vitest/CI setup for V8 LCOV and the PR coverage gate.
- **Intervention:** Edited.
- **Human changes:** The user chose the disclosure, data-handling, DoD, repository, RTM, quality-gate, test, and threat-model rules, including the 80% changed-line target.
- **Files affected:** `fe/docs/*.md` (excluding the deferred release checklist), `fe/package.json`, `fe/pnpm-lock.yaml`, `fe/vite.config.ts`, `fe/.github/workflows/ci.yml`, `fe/.gitignore`.
- **Validation:** `pnpm build` passed. A focused Vitest coverage run passed 7 tests and generated LCOV. The full suite ended with 390 passing and 8 failing tests in the already-modified `ProductCreatePage.test.tsx` and `SupplierReturnsPage.test.tsx`. The local diff-cover command was not run because Python is not installed on this workstation.

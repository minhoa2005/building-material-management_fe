# Frontend agent instructions

Before analyzing, planning, or changing the frontend, read [context.md](context.md) in full. Use the shared business rules and relevant use case cards as the basis for implementation. The context describes both existing and proposed functionality, so check the current source code before drawing conclusions or making changes.

When changing APIs, permissions, data, or business rules that affect the backend, also read the [backend context](../building-material-management/context.md) and keep the frontend–backend contract consistent. Preserve roles, warehouse scope, versions, evidence, and document milestones. The UI only supports access control; the backend remains responsible for authorization decisions.

Before creating, changing, or reviewing any frontend screen, component, style, or theme token, read [DESIGN.md](DESIGN.md) in full and follow it. Its rules on shared components, layout, spacing, typography, color, accessibility, and role-aware design are mandatory, not suggestions. Do not introduce arbitrary font sizes, hex/rgb/hsl literals, or arbitrary spacing values. If a task or existing code conflicts with DESIGN.md, report the conflict and ask the user before deviating; do not silently override it. Before finishing UI work, go through the acceptance checklist in DESIGN.md section 9 and report any item you could not verify.

Before starting code changes, pull the latest `main` into the current working branch. Check the repository status first and preserve existing changes; if pulling would risk overwriting work or cannot be completed safely, explain the blocker and ask the user how to proceed.

When documentation changes, record the changes in the [documentation changelog](../building-material-management/git_doc/change_logs.md).

Run only the tests related to the parts added or changed in the task: the changed files, their direct tests and any test covering the changed contract. Do not run the full suite unless the user asks or the change touches shared code. Report which tests were run and which were skipped.

After completing a feature, suggest that the user push the code. Do not automatically commit or push.

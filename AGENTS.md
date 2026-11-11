# Frontend agent instructions

Before analyzing, planning, or changing the frontend, read [context.md](context.md) in full. Use the shared business rules and relevant use case cards as the basis for implementation. The context describes both existing and proposed functionality, so check the current source code before drawing conclusions or making changes.

When changing APIs, permissions, data, or business rules that affect the backend, also read the [backend context](../../BE/building-material-management/context.md) and keep the frontend–backend contract consistent. Preserve roles, warehouse scope, versions, evidence, and document milestones. The UI only supports access control; the backend remains responsible for authorization decisions.

Before starting code changes, pull the latest `main` into the current working branch. Check the repository status first and preserve existing changes; if pulling would risk overwriting work or cannot be completed safely, explain the blocker and ask the user how to proceed.

When documentation changes, record the changes in the [documentation changelog](../../BE/building-material-management/git_doc/change_logs.md).

After completing a feature, suggest that the user push the code. Do not automatically commit or push.

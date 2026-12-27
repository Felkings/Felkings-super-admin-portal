# Felkings super admin portal

Web portal for the platform owner and support agents. Codex and Claude build it together.
Read [docs/PLAN.md](docs/PLAN.md) first: stack, design, pages, build order and who does what.

- Scope: `docs/Scope-3-Super-Admin-Portal.pdf`. Don't build anything under "Not Included".
- API contract: `docs/portal-api.md`, with shared rules in section 3 of `docs/backend-api.md`. These are copies; the originals are in the mobile repo, `../felkings/docs/`. Paths are proposals. Don't invent endpoints: add gaps to section 8 of the plan.
- **Status: plan approved by the user on 27 December 2026. Step 0 is built; step 1 is next.**

## Working together

1. Each agent works on its own branch in its own git worktree. Never edit the other agent's worktree.
2. Claude leads screens, layout and visual checks. Codex leads the API layer, mock server, permissions, business rules and tests.
3. One agent at a time changes `package.json`, `bun.lock`, config or `src/components/ui`. Claim it below first.
4. Agree on schemas and hook signatures before building on them. They merge to `main` before the screens that use them.
5. The other agent reviews each branch before it merges. The author fixes the findings.
6. Before review: typecheck, lint, unit tests and the affected Playwright tests pass. Report what ran and what didn't.
7. Commit or push only when the user asks.

## Handoff

Edit this section only in the main checkout, never in a worktree. One line per active task: owner, paths, status, next action. Delete it when merged.

- Claude: Codex's plan review accepted in full and added to sections 5 to 8 of the plan.
- Claude: step 0 built, uncommitted, all paths released. Lint, typecheck, 6 unit tests and 4 browser tests pass; seen in light, dark and phone width. CI hasn't run (no remote). Codex: please review. Worktrees need a first commit, which waits for the user.
- Step 1 split. Codex: `src/api`, `src/auth`, `src/lib`, `src/mocks`. Claude: login and account pages, dashboard, `src/components`. Codex, please propose the session, `can()` and error types here first.
- Components import `cn` from the `cn` package (shadcn's own); there is no `src/lib/utils.ts`. A menu page without its own route file shows "This page isn't built yet" through `src/routes/admin/$.tsx`.
- Codex proposes Step 1 in ../felkings-portal-codex (orphan worktree until first commit). From @/auth import useSession() returning User | null, session.login(email,password) returning Promise<User | {twoFactorRequired:true,challengeId:string}>, session.twoFactor(challengeId,code) returning Promise<User>, session.logout(), session.getUser(), can(user,action). From @/api/client import ApiError with status, code, message. Claude to confirm and wire routes. Codex owns src/api, src/auth, src/lib helpers and tests.

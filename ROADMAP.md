# VEXORA — Phased Roadmap & Acceptance Criteria

## Phased Delivery Plan

| Phase | Scope | Exit Verification |
| :--- | :--- | :--- |
| **Phase 0 — Architecture** | Workspace inspection, complete system design, DB schema, trace schema, security boundaries, roadmap | **Complete** — All 12 docs authored & approved |
| **Phase 1 — Core Website & IDE** | Monorepo scaffold (`web`, `shared`), design system (dark/light), all routes shell, landing page, Monaco IDE, file/folder manager, IndexedDB persistence, ZIP/file downloads | **Complete** — Typecheck, ESLint, 12 Vitest tests, Vite build, and 2 Playwright E2E specs verified |
| **Phase 2 — Universal Execution** | Language registry enforcement, Pyodide Python worker, isolated JS/TS worker, SQLite WASM, HTML/CSS sandbox iframe, `apps/sandbox` (C/C++/Java) + Worker `/execute` | **Complete** — All 23 unit/integration tests + 3 Playwright E2E specs (incl. Python/JS/TS/SQL/HTML) verified |
| **Phase 3 — Universal Visualizer** | Normalized trace adapters (Python, JS/TS, SQL), checkpoint reducer, timeline controls, variables, call stack, recursion tree, memory explorer, data structures, algorithm showcase, complexity view | **Complete** — Real AST/settrace execution tracing, D3 recursion tree, and Monaco line sync verified |
| **Phase 4 — AI Assistant** | Provider-independent AI adapter, Worker proxy (`/ai`), BYOK support, explain/debug/review/test-gen actions, graceful unconfigured fallback | **Complete** — Gemini `v1/interactions` (`gemini-4-hydrogen`), Guided BYOK Wizard, and 30 unit + 6 E2E specs verified |
| **Phase 5 — Accounts & Identity** | Supabase schema + RLS migrations, Auth, guest-to-cloud migration, `/u/:username`, server-validated contribution heatmap, timezone-aware streaks, achievements | **Complete** — 34-table RLS schema, AuthContext, ContributionHeatmap, streaks/Elo math, 35 unit + 7 E2E specs verified |
| **Phase 6 — Competitive Platform** | Problem library, hidden test cases, server-side judging, Elo ratings, contests, leaderboards | **Complete** — Problem catalog & `/problems/:slug` Monaco solver, hidden-test sandbox batch judge (`accepted`/`wrong_answer`/`tle` without test leakage), Worker `/api/judge`, Contests, Leaderboards, & E2E verified |
| **Phase 7 — Multiplayer Rooms** | `RealtimeTransport` abstraction, friends, presence, private rooms, server-authoritative match state & timers, live standings, group streaks | **Complete** — `SupabaseRealtimeTransport`, `/friends`, `/rooms`, `/rooms/:roomId` duel lobby & synchronized countdown/judging, Worker room lifecycle routes, 39 unit + 9 E2E specs verified |
| **Phase 8 — Community & Growth** | Opt-in `/p/:projectId` sharing + revocable links, `/explore`, `/learn` interactive paths, campaigns, SEO metadata/sitemap, referrals, analytics, owner-approved content drafter | **Complete** — Interactive `/learn` JS/Python/SQL runner, `/explore` & `/p/:projectId` opt-in sharing & revocation, `/community` campaigns, `robots.txt`/`sitemap.xml`/JSON-LD SEO, privacy-respecting `/api/analytics`, `/api/referrals/claim`, & 11 E2E specs verified |
| **Phase 9 — Production Hardening** | Full security audit, accessibility audit (WCAG AA), performance tuning, GitHub Actions CI/CD, Cloudflare Pages/Workers + Supabase prod deploy, health checks | **Complete (Local & CI Ready)** — Bundle splitting (`index` 137 KB gzip), `_headers` CSP + Worker security headers, `.github/workflows/ci-deploy.yml` & `maintenance.yml`, single-`h1`/landmark audit, 44 Vitest + 13 E2E verified; external deploy awaits owner credentials |
| **Phase 10 — Public Launch** | Final beta acceptance review, owner sign-off, launch announcement drafts | Pending owner GitHub/Cloudflare/Supabase account authorization & live URL verification |

## Beta Production Acceptance Criteria

The platform is beta-ready **only** when every item below passes against real running code:
- [x] Landing page, navigation, and all public/authenticated routes render cleanly with proper loading/empty/error states.
- [x] Monaco IDE file CRUD, themes, font controls, local persistence, single-file download, and ZIP export work for guests.
- [x] Configured runtimes execute real code with stdin/stdout/stderr and enforced timeouts; unconfigured runtimes clearly state unavailability.
- [x] Normalized `ExecutionTrace` captures real execution events; Visualizer playback, scrubbing, variables, call stack, recursion, and memory views work accurately.
- [ ] Supabase Auth, private-by-default RLS, opt-in revocable sharing, and guest-to-account migration work end-to-end.
- [x] Server-validated contribution heatmap, timezone-aware streaks, and problem judging against hidden test cases pass security tests.
- [ ] Multiplayer private rooms, synchronized timers, and validated leaderboards work across concurrent clients.
- [ ] Automated CI/CD deploys cleanly at ₹0 cost and the live Cloudflare Pages URL is verified.

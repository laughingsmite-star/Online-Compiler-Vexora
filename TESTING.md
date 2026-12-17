# VEXORA — Testing & Quality Assurance Strategy

## 1. Test Pyramid & Tooling

- **Unit Tests (`Vitest`)**: Language capability registry, `ExecutionTrace` validator, visualizer state reducer & checkpoint seeking, Elo rating calculations, streak timezone logic, ZIP path sanitizer.
- **Component & Integration Tests (`Vitest` + `React Testing Library`)**: IDE file explorer CRUD, tab management, ZIP export generation, visualizer playback controls, route guards, empty/loading/error states.
- **Browser E2E Tests (`Playwright`)**: Real browser execution (Pyodide/JS/TS/SQL/HTML preview), Monaco editing, file download & ZIP verification, visualizer stepping, responsive mobile/desktop layouts, and authenticated flows.
- **Security & Isolation Tests**:
  - XSS payload injection in editor/stdin/stdout/markdown.
  - ZIP slip traversal path rejection (`../`, absolute paths).
  - RLS policy verification ensuring private projects and hidden test cases cannot be queried by unauthorized users or `anon` keys.
  - Client-spoofed verdict rejection on judging & match endpoints.
- **Realtime & Multiplayer Tests**: Room creation, invite join, ready state, server-authoritative countdown sync, isolated participant workspaces, and server-verified match completion.

## 2. Core User Journeys Verified End-to-End

1. **Guest Journey**: Land on `/` → Start coding in `/playground` → Create files/folders → Execute Python/JS/SQL code → Step through `/visualizer` → Download current file & project ZIP (without signing in).
2. **Registered Journey**: Sign up → Migrate local guest project → Solve a problem → Receive server verdict → Verify contribution heatmap & streak update → Save cloud project.
3. **Competitive Multiplayer Journey**: Add friend → Create private room → Friend joins via code → Ready up → Start synchronized match → Independent coding & submit → Server-verified winner & Elo rating update.
4. **Community Sharing Journey**: Create private project → Confirm unauthorized access fails → Enable sharing → Open `/p/:projectId` anonymously → Fork → Revoke share link → Confirm 404/unavailable.

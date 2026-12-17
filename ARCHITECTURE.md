# VEXORA — System Architecture

## 1. Architectural Principles

1. **TypeScript-First Modular Monorepo**: Shared domain contracts (`packages/shared`) enforce end-to-end type safety across the React client (`apps/web`), Cloudflare Worker API (`apps/api`), and sandbox runner (`apps/sandbox`).
2. **Guest-First, Account-Enhanced**: Every core IDE, file download, local execution, and visualizer workflow works for unauthenticated visitors via browser storage (`IndexedDB` + `localStorage`), with opt-in guest-to-account migration on sign-up.
3. **Provider-Independent Seams**: Execution providers, AI providers, and Realtime transports sit behind strict TypeScript interfaces so free-tier components can be swapped without rewriting product logic.
4. **Honest Capability Signaling**: Features dependent on unconfigured external infrastructure (e.g., native C/C++/Java sandbox when offline, or AI when no key/provider is configured) clearly report their status and disable unavailable actions rather than faking results.
5. **Strict Security Boundaries**: Untrusted code never runs inside privileged host/Worker contexts; hidden test cases never leave the server; private projects stay private unless explicitly shared.

## 2. High-Level System Topology

```mermaid
flowchart TB
    Browser["Web Client (Cloudflare Pages)<br/>React + TypeScript + Vite + Monaco + D3"]
    Wasm["In-Browser Runtimes<br/>Pyodide | JS Worker | SQLite WASM | HTML Iframe"]
    Worker["API Gateway (Cloudflare Workers)<br/>Auth verify | Rate limit | Judging | Rooms | AI Proxy"]
    SupaAuth["Supabase Auth"]
    SupaDB["Supabase PostgreSQL + RLS"]
    SupaRT["Supabase Realtime"]
    SupaStore["Supabase Storage (Compressed Traces / Exports)"]
    Sandbox["Isolated Native Sandbox Service<br/>(Docker / nsjail / Judge0-compatible Runner)<br/>C | C++ | Java | Judging"]
    AI["External AI Providers<br/>(BYOK / Free-Tier Provider)"]

    Browser --> Wasm
    Browser -->|"HTTPS JSON"| Worker
    Browser <-->|"JWT / Auth"| SupaAuth
    Browser <-->|"WebSocket (Room State / Presence)"| SupaRT
    Worker -->|"Service Role / Scoped Queries"| SupaDB
    Worker -->|"Signed URLs / Objects"| SupaStore
    Worker -->|"Signed Execution Request"| Sandbox
    Worker -->|"Server-side / Ephemeral Key"| AI
```

## 3. Infrastructure Constraints & Free-Tier Reality (₹0 Budget)

All architectural decisions explicitly account for verified free-tier limits:

| Service | Free-Tier Limits | Architectural Mitigation |
| :--- | :--- | :--- |
| **Cloudflare Pages** | Unlimited static bandwidth/requests, 500 builds/month, 1 concurrent build, 25 MiB max file, 20,000 files | Lazy-load Pyodide/WASM assets from official CDNs with SRI/caching; code-split Monaco, D3, and visualizer views to stay well under 25 MiB per asset. |
| **Cloudflare Workers** | 100,000 req/day, **10 ms CPU time/invocation**, 128 MB RAM, 50 subrequests | Workers act strictly as thin I/O orchestrators (JWT checks, DB queries, AI streaming proxy, sandbox dispatch). Never run compilers, heavy AST parsing, or arbitrary code inside Workers. |
| **Supabase PostgreSQL** | **500 MB DB storage**, shared CPU/RAM, **auto-pauses after 7 days inactivity**, no PITR | Keep large traces/blobs out of Postgres rows; cap trace size, store optional shared traces compressed in Supabase Storage (1 GB free) or IndexedDB locally; add scheduled/health-check awareness for inactivity pausing. |
| **Supabase Auth** | 50,000 MAUs | Standard email/OAuth flows; registration remains optional for core IDE/visualizer. |
| **Supabase Realtime** | **200 concurrent connections**, 2M messages/month, 256 KB max payload | Broadcast compact state diffs (not full source files every keystroke); scope room channels to active matches; abstract behind `RealtimeTransport` for future Durable Objects migration. |
| **Native Execution (C/C++/Java)** | Cloudflare Workers cannot run native binaries; no free serverless provider offers unlimited compilation | Run browser WASM for Python/JS/TS/SQL/HTML/CSS; route C/C++/Java & server-side judging to a separately deployable `apps/sandbox` container (local Docker/compilers in dev, free-tier VM or replaceable external runner in prod) with strict quotas. |

## 4. Module Boundaries

### 4.1 `packages/shared`
- `languages/registry.ts`: Single source of truth for supported languages, extensions, Monaco IDs, starter templates, and capability flags (`syntax`, `compile`, `execute`, `trace`, `visualize`).
- `trace/schema.ts`: Normalized `ExecutionTrace` and `ExecutionEvent` TypeScript types and runtime validators.
- `schemas/`: Request/response Zod schemas for projects, submissions, rooms, matches, and profiles.
- `rating/elo.ts`: Pure deterministic Elo/Glicko-inspired rating calculations and streak date helpers.

### 4.2 `apps/web`
- **Design System**: Tokenized CSS variables (`dark` charcoal primary + `light` theme), accessible Radix/shadcn-style primitives, reduced-motion support.
- **IDE Workspace**: Resizable 3-pane layout (Explorer, Monaco Tabs, Input/Output/Inspector/Visualizer), local IndexedDB project store, `jszip` export.
- **Visualizer Engine**: Deterministic trace player (`stepForward`, `stepBackward`, `seek`, `play`), state-diff reducer reconstructing variable snapshots/call stacks per step, SVG/Canvas renderers for arrays, trees, graphs, recursion trees, and memory diagrams.
- **App Routes**: Public SEO/discovery pages + authenticated dashboard, friends, rooms, and settings.

### 4.3 `apps/api` (Cloudflare Workers)
- Stateless HTTP router (`Hono`) verifying Supabase JWTs.
- Endpoints for `/health`, `/execute` (dispatches to sandbox), `/judge` (server-side test evaluation), `/rooms` & `/matches` (server-authoritative state transitions), `/contributions` (server-validated activity recording), `/ai` (BYOK/configured provider proxy without secret logging), and `/shares` (public opt-in project/trace retrieval).

### 4.4 `apps/sandbox` (Isolated Native Runner)
- Node/Docker microservice wrapping isolated `nsjail` / unprivileged container execution with `ulimit` / cgroup CPU, memory, process, filesystem, and network `--network=none` restrictions.
- Supports compilation & execution for C (`gcc`), C++ (`g++`), Java (`javac`/`java`), plus optional Python/server-side judging isolation.
- Communicates with `apps/api` via HMAC-signed requests or bearer token over TLS.

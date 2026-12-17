# VEXORA — Code. Visualize. Compete.

> **Status:** Phase 0 (Architecture & Blueprint)  
> **Budget Constraint:** ₹0 initial infrastructure budget (free-tier-first, modular & replaceable)

VEXORA is a browser-first programming ecosystem combining an online IDE, an execution visualization engine, structured algorithm learning paths, a competitive programming judge, chess-style multiplayer coding matches, and developer identity/contribution tracking.

## Core Capabilities

- **Online IDE (`/playground`)**: Monaco-powered multi-file workspace with folder management, tabs, keyboard shortcuts, themes, local persistence, and zero-auth ZIP/file downloads.
- **Universal Execution Engine**: Provider-independent adapter architecture combining in-browser WebAssembly runtimes (Python via Pyodide, JS/TS via isolated Web Workers, SQL via SQLite WASM, HTML/CSS via sandboxed iframes) with an isolated native sandbox service for compiled languages (C, C++, Java; Kotlin/Swift prepared in registry).
- **Execution Visualizer (`/visualizer`)**: Step-forward/backward timeline, variable inspector, call stack, recursion tree, educational stack/heap memory model, data structures, control flow, and algorithm animations driven by a normalized `ExecutionTrace` event format.
- **Competitive Programming (`/problems`, `/contests`, `/leaderboards`)**: Problem library, server-side judging against hidden test cases, Elo/Glicko-inspired competitive ratings separated from XP/activity points.
- **Chess-Style Multiplayer Coding (`/rooms`, `/rooms/:roomId`)**: Private invite rooms, synchronized countdown timers, independent participant workspaces, server-authoritative match state, and live standings.
- **Developer Identity & Growth (`/u/:username`, `/explore`, `/learn`)**: Opt-in public projects and shared visualizations, GitHub-inspired server-validated contribution heatmap, timezone-aware streaks, friend groups, and SEO-indexable educational pages.

## Repository Layout (Planned Monorepo)

```text
vexora/
├── apps/
│   ├── web/          # React + TypeScript + Vite + Tailwind + Monaco + D3 + Motion
│   ├── api/          # Cloudflare Workers API gateway (auth, judging, rooms, AI proxy)
│   └── sandbox/      # Isolated container runner for C, C++, Java (separate from Workers)
├── packages/
│   └── shared/       # Language capability registry, Trace schema, Zod validators, Elo math
├── supabase/
│   ├── migrations/   # PostgreSQL schema, indexes, constraints, RLS policies
│   └── seed/         # Curated starter problems, algorithms, and learning paths
└── .github/
    └── workflows/    # CI/CD: typecheck, lint, unit, integration, Playwright, deploy
```

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System topology, monorepo modules, free-tier constraints, and replacement seams |
| [PRODUCT_REQUIREMENTS.md](./PRODUCT_REQUIREMENTS.md) | Routes, user journeys, functional specs, and non-goals |
| [EXECUTION_ENGINE.md](./EXECUTION_ENGINE.md) | Language capability registry, browser WASM runtimes, and native sandbox protocol |
| [TRACE_SCHEMA.md](./TRACE_SCHEMA.md) | Normalized `ExecutionEvent` & `ExecutionTrace` contract and adapter rules |
| [VISUALIZER_ENGINE.md](./VISUALIZER_ENGINE.md) | Timeline player, memory/data-structure views, animations, and performance |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | PostgreSQL schema, indexes, constraints, RLS, and contribution/rating rules |
| [SECURITY_MODEL.md](./SECURITY_MODEL.md) | Sandbox isolation, anti-cheat, privacy boundaries, ZIP safety, and AI key handling |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Zero-cost Cloudflare + Supabase topology, CI/CD, health checks, and rollback |
| [GROWTH_STRATEGY.md](./GROWTH_STRATEGY.md) | Organic SEO, shareable visualizations, referrals, and human-approved content |
| [TESTING.md](./TESTING.md) | Unit, integration, Playwright E2E, security, and realtime verification strategy |
| [ROADMAP.md](./ROADMAP.md) | Phased delivery milestones (Phase 0–10) and beta acceptance criteria |

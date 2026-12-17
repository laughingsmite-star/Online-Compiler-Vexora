# VEXORA — Product Requirements Document (PRD)

## 1. Product Vision & Positioning

- **Name**: VEXORA (temporary brand)
- **Tagline**: *Code. Visualize. Compete.*
- **Mission**: Unite browser-based coding, live execution visualization, structured algorithm learning, competitive programming, and chess-style multiplayer matches into one cohesive platform.
- **Non-Fabrication Rule**: Never display fabricated user counts, testimonials, ratings, customer logos, or fake AI/execution outputs.

## 2. Route Map

### Public Routes
| Route | Purpose |
| :--- | :--- |
| `/` | Editorial landing page (hero, interactive editor & visualizer previews, supported languages, features, FAQ, footer) |
| `/playground` | Full online IDE with file explorer, Monaco tabs, I/O, and optional visualizer/AI panels |
| `/visualizer` | Dedicated execution visualizer & algorithm playground |
| `/algorithms` | Curated algorithm catalog (sorting, searching, DP, backtracking, graphs, trees) |
| `/learn` | Structured programming & data-structure learning paths |
| `/problems` | Competitive programming problem library with difficulty & category filters |
| `/contests` | Daily, weekly, monthly, and seasonal competition discovery |
| `/leaderboards` | Global, friends, weekly, monthly, seasonal, and team rankings |
| `/community` | Public community feed, featured algorithms, and community challenges |
| `/explore` | Opt-in public projects and shared execution visualizations |
| `/u/:username` | Public developer profile, badges, rating, and contribution heatmap (privacy-controlled) |
| `/p/:projectId` | Public shared project / visualization viewer with Fork action |
| `/docs` | Platform documentation, trace capabilities, and fair-play rules |
| `/privacy` | Privacy policy & data retention details |
| `/terms` | Terms of service |

### Authenticated Routes
| Route | Purpose |
| :--- | :--- |
| `/dashboard` | Personal overview: recent projects, active streak, daily challenge, friend activity |
| `/profile` | Personal profile editor and privacy controls |
| `/projects` | Cloud-saved projects management and sharing settings |
| `/friends` | Friend requests, friend list, presence, group streaks, blocking/reporting |
| `/rooms` | Multiplayer coding room browser & private room creation/join by invite code |
| `/rooms/:roomId` | Active multiplayer room (lobby, ready check, synchronized match workspace, standings) |
| `/matches` | Past competitive & friend match history and rating deltas |
| `/settings` | Editor preferences, theme, timezone, notification & privacy settings, BYOK AI keys |
| `/notifications` | Friend requests, room invites, campaign & milestone alerts |

## 3. Core Functional Requirements

### 3.1 Online IDE & File Management
- Monaco Editor with multi-tab editing, minimap, folding, find/replace, auto-indent, bracket matching, font size, themes, and distraction-free mode.
- Resizable/collapsible left (Explorer), bottom (stdin/stdout/stderr/status), and right (Inspector/Call Stack/Visualizer/AI) panels.
- File CRUD: new file, new folder, rename, duplicate, delete, local file import, search, autosave to `IndexedDB` (guests) and cloud sync (authenticated).
- **Downloads (No Auth Required)**: Download current file, download all files, download ZIP preserving directory structure and filenames (`jszip`), export project JSON bundle.

### 3.2 Language Ecosystem
11 languages in the central capability registry:
- **Execution Priority 1 (Browser + Native)**:
  - Python (`.py`): Pyodide in browser + full AST/sys.settrace execution tracing.
  - JavaScript (`.js`) & TypeScript (`.ts`): Isolated Web Worker + AST/instrumentation tracing.
  - SQL (`.sql`): SQLite WASM (`sql.js`) in browser + query/table-state tracing.
  - HTML (`.html`) & CSS (`.css`): Sandboxed `iframe` (`sandbox="allow-scripts"`) live preview.
  - C (`.c`), C++ (`.cpp`), Java (`.java`): Isolated native sandbox service (`apps/sandbox`) with clear availability status; Run disabled when sandbox is not configured.
- **Prepared Adapters (Phase 2+ Extensible)**:
  - Kotlin (`.kt`), Swift (`.swift`): Syntax highlighting, file templates, and adapter stubs; Run button explicitly marked unavailable until sandbox runtimes are provisioned.

### 3.3 Competitive Programming & Chess-Style Multiplayer
- **Problems**: Title, statement, difficulty (`Beginner`..`Expert`), category tags, constraints, sample cases, hidden server-only test cases, editorial, hints.
- **Server-Side Judging**: `Accepted`, `Wrong Answer`, `Time Limit Exceeded`, `Memory Limit Exceeded`, `Compilation Error`, `Runtime Error`.
- **Multiplayer Rooms**: Invite codes, waiting lobby, ready toggles, host match config (`1v1`, `Friends Tournament`, `Team vs Team`, `Time-Limited Race`), server-authoritative countdown timer, independent code editors per participant, live submission status & standings, rematch.

### 3.4 Developer Identity, Contributions & Streaks
- **Contribution Heatmap**: Yearly GitHub-style grid with year selector, category breakdown, server-validated meaningful events (accepted submissions, completed lessons, milestones, shared visualizations, match participation). Zero points for refreshes or empty runs.
- **Gamification**: Dual-track progression:
  - *Competitive Rating*: Elo/Glicko-inspired rating strictly from rated matches/contests.
  - *Activity XP & Streaks*: Timezone-aware daily streaks, grace period, streak-freeze tokens, friend streak groups.

### 3.5 AI Programming Assistant
- Actions: Explain selection/program/trace, debug error, suggest improvements, generate comments/tests, explain algorithm/complexity.
- Provider-independent adapter: User BYOK (kept in memory/session or encrypted header, never bundled or logged) or server-configured free provider. Explicit unavailable state when unconfigured.

## 4. Non-Goals & Guardrails
- No paid subscriptions, ad spend, or automated domain purchases.
- No unapproved external social media publishing.
- No client-side trust for problem verdicts, ratings, or contribution counts.
- No automatic public exposure of user projects.

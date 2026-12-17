# VEXORA — Security & Privacy Model

## 1. Threat Model & Mitigations

| Threat | Mitigation |
| :--- | :--- |
| **Arbitrary Code Execution (Server)** | User code never runs on Cloudflare Workers or host Node processes. Browser runtimes run inside Web Workers / sandboxed iframes; native C/C++/Java run inside isolated ephemeral containers (`--network=none`, non-root, read-only rootfs, CPU/RAM/process `ulimit`s). |
| **XSS / DOM Injection** | Strict Content Security Policy (CSP); HTML/CSS live preview uses `<iframe sandbox="allow-scripts">` (no `allow-same-origin`); Markdown/code outputs are escaped; never `dangerouslySetInnerHTML` untrusted user code or error logs. |
| **SQL Injection** | Parameterized Supabase/PostgreSQL queries and Zod schema validation on all Worker inputs; SQLite WASM runs purely client-side in an ephemeral in-memory DB. |
| **ZIP Slip / Malicious Uploads** | On local import or ZIP handling: reject paths containing `..`, leading `/`, backslashes escaping root, symlinks, > 200 files, or > 2 MB total uncompressed size. |
| **Private Project Exposure** | `projects.is_public` defaults to `false`. RLS enforces `auth.uid() = owner_id`. Public shares use unguessable UUID/slug tokens in `shared_projects` and support instant `is_revoked = true` invalidation. |
| **Hidden Test Case Leakage** | `problem_test_cases` rows with `is_hidden = true` are blocked by RLS for all `anon` and `authenticated` JWTs. Judging returns verdict + counts + failure category without echoing hidden inputs/outputs. |
| **Competition Cheating & Client Trust** | Match timers, problem assignment, submission verdicts, and Elo updates are strictly server-authoritative. Rate limiting (e.g., max 1 submission per 5s per user/problem) prevents judge flooding. |
| **API Key / Credential Exposure** | No server secrets in `apps/web` bundle. BYOK AI keys are sent over HTTPS directly from browser to Worker proxy per request (never persisted in plaintext logs or DB). |
| **Contribution / Streak Farming** | Unique `(user_id, category, source_ref)` constraints + server-side verification ensure page reloads or empty runs never inflate heatmaps or referrals. |
| **Abuse & Harassment** | `user_blocks` and `abuse_reports` tables; blocked users cannot send friend requests, room invites, or see blocked user presence. |

## 2. Data Privacy & Retention

- **Guest Privacy**: Guest code, projects, and activity stay strictly in browser `IndexedDB`/`localStorage`. Migration to a Supabase account occurs only with explicit user consent upon sign-up.
- **Profile Privacy**: `profiles.privacy_settings` allows hiding rating history, friend list, or contribution details independently.
- **Analytics Hygiene**: `analytics_events` stores salted session hashes rather than raw IPs or sensitive source code, with automated retention pruning to respect privacy and the 500 MB DB cap.

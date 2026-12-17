# VEXORA — Zero-Cost Deployment & CI/CD

## 1. Infrastructure Stack (₹0 Budget)

- **Source Control & CI**: GitHub (`main` = production, `dev` = preview).
- **Frontend Hosting**: Cloudflare Pages (`*.pages.dev` free subdomain; never auto-purchase a domain).
- **API Backend**: Cloudflare Workers (`wrangler` deploy).
- **Database, Auth, Realtime, Storage**: Supabase Free Tier.
- **Native Execution Sandbox**: Separately deployable Docker service (`apps/sandbox`); optional in environments where a free container/VM host is configured.

## 2. CI/CD Pipeline (`.github/workflows/ci-deploy.yml`)

```text
Push / PR
  ├─▶ Typecheck (tsc --noEmit)
  ├─▶ Lint (eslint)
  ├─▶ Unit & Integration Tests (vitest)
  ├─▶ Production Build (vite build)
  ├─▶ Browser E2E & Security Smoke (playwright)
  └─▶ [On main & all checks green + secrets present]
        ├─▶ Apply Supabase Migrations (manual approval gate for destructive SQL)
        ├─▶ Deploy Cloudflare Worker (apps/api)
        ├─▶ Deploy Cloudflare Pages (apps/web)
        └─▶ Post-Deploy Health Check (/health + public URL HTTP 200 verification)
```

### Failure & Rollback Policy
- Deployments run **only** if typecheck, lint, unit, integration, and build checks pass.
- If health check fails after deploy, Cloudflare Pages/Workers retain the previous live deployment; the pipeline reports the exact failing step and never fabricates success.

## 3. Required Secrets (Owner-Provided)

- `CLOUDFLARE_API_TOKEN` & `CLOUDFLARE_ACCOUNT_ID`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Worker-only), `SUPABASE_ACCESS_TOKEN` / `SUPABASE_DB_URL`
- Optional: `SANDBOX_URL` & `SANDBOX_HMAC_SECRET`, `GEMINI_API_KEY` (or alternative free AI provider key)

## 4. Operational Free-Tier Safeguards

- **Supabase 7-Day Inactivity Pause**: Documented in `/docs` and monitored via `/health`; lightweight scheduled health ping (optional, owner-enabled) or manual unpause instructions.
- **Worker 100k/day Quota**: Edge cache public GET routes (`/algorithms`, `/explore`, `/sitemap.xml`) and enforce per-IP / per-user rate limits.

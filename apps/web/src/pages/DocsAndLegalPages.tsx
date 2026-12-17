import React from 'react';
import { Badge, Panel } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';

export function DocsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta
        title="Documentation — VEXORA"
        description="Technical architecture, execution isolation model, trace capabilities, and competitive rules."
      />
      <Badge tone="cyan">Platform Documentation</Badge>
      <h1 className="text-3xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
        VEXORA Technical Overview
      </h1>
      <Panel className="p-6 space-y-4 text-sm text-[var(--vx-text-muted)] leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-[var(--vx-text)] mt-0">
            Execution &amp; Security Boundaries
          </h2>
          <p className="m-0">
            Browser-supported languages (Python via Pyodide, JS/TS via isolated Web Workers, SQL
            via SQLite WASM, HTML/CSS via sandboxed iframes) never run on the host UI thread.
            Native compiled runtimes (C, C++, Java) run in an isolated container sandbox separate
            from Cloudflare Workers.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-[var(--vx-text)]">
            Normalized Execution Tracing
          </h2>
          <p className="m-0">
            Every supported runtime translates real execution events into the normalized
            ExecutionTrace v1.0 contract. Uncaptured runtime features are explicitly reported in
            trace coverage metadata.
          </p>
        </section>
      </Panel>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta
        title="Privacy Policy — VEXORA"
        description="How VEXORA handles guest local storage, private projects, and privacy-respecting analytics."
      />
      <h1 className="text-3xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
        Privacy Policy
      </h1>
      <Panel className="p-6 space-y-3 text-sm text-[var(--vx-text-muted)] leading-relaxed">
        <p className="m-0">
          Guest projects remain in your browser&apos;s IndexedDB and localStorage until you choose to
          export them or migrate them to a registered account.
        </p>
        <p className="m-0">
          Registered user projects are private by default. Public sharing requires explicit user
          opt-in and can be revoked at any time. User-provided AI API keys are never embedded in
          frontend bundles or persisted in plaintext server logs.
        </p>
      </Panel>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageMeta
        title="Terms of Service — VEXORA"
        description="Terms of service, fair-play competition rules, and acceptable sandbox usage."
      />
      <h1 className="text-3xl font-bold m-0" style={{ fontFamily: 'var(--vx-font-display)' }}>
        Terms of Service
      </h1>
      <Panel className="p-6 space-y-3 text-sm text-[var(--vx-text-muted)] leading-relaxed">
        <p className="m-0">
          Execution sandboxes are provided strictly for programming, learning, visualization, and
          competitive problem solving. Attempts to bypass sandbox boundaries, exhaust shared
          resources, or automate fake accounts/submissions are prohibited.
        </p>
      </Panel>
    </div>
  );
}

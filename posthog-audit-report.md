# PostHog Audit Report

> **Project changes:** none. This was a read-only audit; the only file created is this report (`posthog-audit-report.md`). A mirror lives in PostHog: https://us.posthog.com/project/802784/notebooks/I7aJNlvu
>
> **Manual next steps:** (1) set `PUBLIC_POSTHOG_PROJECT_TOKEN` / `PUBLIC_POSTHOG_HOST` in your build environment; (2) put a first-party reverse proxy in front of PostHog ingestion; (3) add authorized URLs in PostHog project settings; (4) optionally wire error-tracking alerts/rate limits and bump `posthog-js` to 1.458.0.

## Summary

The project is a static Astro docs site using `posthog-js` through an inline browser snippet (browser runtime only, no server SDK). Source-level setup is healthy: single env-sourced init, static event names, no identity surface. The main gaps are the lack of a reverse proxy and a few PostHog-side project findings (authorized URLs, error-tracking setup). Note that `PUBLIC_POSTHOG_PROJECT_TOKEN` is not set in any local `.env` file (only `.env.example`), so make sure it is set in your build/deploy environment.

**Counts**

- **Errors**: 0 (must fix)
- **Warnings**: 3 (should fix)
- **Suggestions**: 4 (nice to have)
- **Passes**: 10

**Problematic items** _(only `error`, `warning`, `suggestion` — no passes)_

| Severity | Area | Check | File | Details |
|----------|------|-------|------|---------|
| `warning` | Event Capture | Captures route through a reverse proxy | src/components/posthog.astro:79 | api_host is the default PostHog host; no first-party proxy, so ad blockers drop some events. |
| `warning` | Live Data | No authorized URLs configured | | No authorized URLs configured; some filters won't work. |
| `warning` | Live Data | Source maps not yet evaluated | | Source map recommendation still computing (no frame stats yet). |
| `suggestion` | Installation | SDK version up to date | | installed 1.457.14, latest 1.458.0 |
| `suggestion` | Live Data | Error alerts not wired | | No alert wired for issue created / reopened / spiking. |
| `suggestion` | Live Data | Issue summaries not enabled | | Issue summaries currently disabled. |
| `suggestion` | Live Data | No ingestion rate limits set | | No rate limit for project or per_issue. |

## Recommended actions

1. **Event Capture · Captures route through a reverse proxy** — `api_host` is the default PostHog host with no first-party proxy. _Why it matters:_ ad/tracking blockers drop a meaningful share of browser events, undercounting usage in funnels and trends. _Fix:_ route ingestion through a path on your own domain (e.g. a Cloudflare Worker/route) and set `PUBLIC_POSTHOG_HOST` to it, with `ui_host` set to `https://us.posthog.com`, at `src/components/posthog.astro:79`. See [reverse proxy docs](https://posthog.com/docs/advanced/proxy).
2. **Live Data · No authorized URLs configured** — PostHog reports no authorized URLs for the project. _Why it matters:_ toolbar and some filters/heatmaps won't work correctly. _Fix:_ add your production and staging domains in Project settings → Authorized URLs. See [PostHog docs](https://posthog.com/docs).
3. **Live Data · Source maps not yet evaluated** — the source map recommendation is still computing, with no stats yet. _Why it matters:_ unresolved stack frames hide the failing line and fragment error grouping. _Fix:_ once computed, if frames are unresolved, run `npx -y @posthog/wizard@latest upload-source-maps`. See [error tracking docs](https://posthog.com/docs/error-tracking).
4. **Installation · SDK version up to date** — `posthog-js` is 1.457.14, latest is 1.458.0. _Why it matters:_ missing fixes and new config options. _Fix:_ bump `posthog-js` in `package.json:87` with `pnpm update posthog-js`. See [JS SDK docs](https://posthog.com/docs/libraries/js).
5. **Live Data · Error alerts not wired** — no alerts for issue created / reopened / spiking. _Why it matters:_ regressions are discovered more slowly. _Fix:_ set them up in Error tracking → Alerts. See [error tracking docs](https://posthog.com/docs/error-tracking).
6. **Live Data · Issue summaries not enabled** — PostHog recommends enabling issue summaries. _Why it matters:_ triage is slower without them. _Fix:_ enable in Error tracking settings. See [error tracking docs](https://posthog.com/docs/error-tracking).
7. **Live Data · No ingestion rate limits set** — no project or per-issue rate limit. _Why it matters:_ an error loop can inflate event volume and cost. _Fix:_ set limits in Error tracking → Settings. See [error tracking docs](https://posthog.com/docs/error-tracking).

## Full audit

### Installation

Whether the PostHog SDK is present, current, and initialized the way the framework expects. Everything downstream depends on this: a missing or stale SDK silently changes which events exist and which config options are honoured.

| Check | Status | File | Details |
|-------|--------|------|---------|
| PostHog SDK installed | pass | | posthog-js@1.457.14 |
| SDK version up to date | suggestion | | installed 1.457.14, latest 1.458.0 |
| Initialization is correct | pass | src/components/posthog.astro:78 | Browser snippet init, token from PUBLIC_POSTHOG_PROJECT_TOKEN, guarded when missing with dev console.error. No .env with the token exists locally (only .env.example). |
| One initialization per runtime | pass | src/components/posthog.astro:78 | Single init in a shared component, included once per page layout. |

#### Assumptions and blind spots

The token env var was only confirmed in `.env.example`; whether it is set in the production build environment is unverified. The init is an inline snippet that loads `array.js` from the configured host, not the npm `posthog-js` package, so the installed npm version may not be what runs in browsers. Verify in PostHog that `$pageview` events arrive from the production domain.

### Identification

Whether the same human maps to one stable `distinct_id` across sessions, runtimes, and logins. Identity defects are the most expensive kind to fix after the fact, because they corrupt person counts, funnels, and retention retroactively rather than going forward.

| Check | Status | File | Details |
|-------|--------|------|---------|
| Stable distinct_id (not session UUID) | pass | | No identify() calls; public docs site, anonymous by design. |
| identify() called before captures / flag evals | pass | | No identify() calls; not applicable. |
| Same distinct_id across client and server | pass | | Single runtime (browser). |
| reset() called on logout / account switch | pass | | No logout/account-switch flow found. |

#### Assumptions and blind spots

_No findings to qualify; the standard checks for this area passed cleanly._

### Event Capture

Whether events are named consistently, reach PostHog reliably, and cover the moments the business actually reasons about. Gaps here don't break anything visibly; they just leave the questions you want to ask unanswerable.

| Check | Status | File | Details |
|-------|--------|------|---------|
| Event names are static and consistent | pass | src/components/markdown/base-switch/bases.ts:69 | All captureEvent() calls use static snake_case literals. |
| Captures route through a reverse proxy | warning | src/components/posthog.astro:79 | api_host is PUBLIC_POSTHOG_HOST / default https://us.i.posthog.com; no first-party proxy. |
| Key activation events captured | pass | src/components/markdown/install-bar.astro:69 | No signup/billing paths; install_command_copied, manual_install_file_copied, component_base_selected captured. |

#### Assumptions and blind spots

Captures go through a `captureEvent` wrapper in `src/lib/analytics.ts` rather than direct `posthog.capture(` calls; all callers were checked. Whether a proxy exists at the CDN/hosting layer (outside the repo) was not verified — check the value of `PUBLIC_POSTHOG_HOST` in your deploy environment.

### Live Data

What PostHog itself has already flagged for this project, read from its recommendations and health checks. These come from ingested data rather than source code, so they catch problems no static scan can see — stack frames that never resolve, syncs that keep failing, alerts nobody wired up.

| Check | Status | File | Details |
|-------|--------|------|---------|
| Open findings in PostHog | pass | | 5 open findings from PostHog |
| No authorized URLs configured | warning | | No authorized URLs configured; some filters won't work. Add your domains in Project settings → Authorized URLs. |
| Error alerts not wired | suggestion | | No alert wired for: issue created, reopened, spiking. Set them up in Error tracking → Alerts. |
| Issue summaries not enabled | suggestion | | Issue summaries are disabled; enable in Error tracking settings. |
| No ingestion rate limits set | suggestion | | No rate limit for: project, per_issue. Set them in Error tracking → Settings. |
| Source maps not yet evaluated | warning | | Recommendation still computing (no frame stats). Upload source maps: npx -y @posthog/wizard@latest upload-source-maps |

#### Assumptions and blind spots

These findings reflect what PostHog has observed in the recent lookback window, so a project that has just started sending data, or one whose findings haven't been recomputed yet, can show a clean area without being clean. The source map recommendation had not finished computing, so its warning status is a placeholder rather than a measured unresolved-frame rate. This is a static site, so source maps matter only if you ship minified JS to the browser.

## About this audit

The PostHog wizard runs this audit in stages: SDK installation → init correctness → identification → event capture → live data → this report. The early stages resolve checks against the project's source tree. The live-data stage reads what PostHog already computed from your ingested data — things no source scan can see, like whether stack frames actually resolve. Every result, pass or otherwise, is recorded in the ledger this report was generated from.

- `error` items break correctness now (events lost, identity broken). Fix first.
- `warning` items work today but cause subtle data-quality bugs. Fix when convenient.
- `suggestion` items are best-practice improvements with measurable upside.

Re-run `posthog-wizard audit` after applying fixes to refresh the ledger.

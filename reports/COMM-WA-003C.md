# COMM-WA-003C — Next.js Major Security Migration Assessment

Date: 2026-07-21  
Repository: `whatsapp-automation` (`/Users/janarroyo/Desktop/watsapp aut`)  
Branch: `develop`  
Baseline: `a3b84eb chore(whatsapp): remediate critical Firebase dependencies`

## 1. Executive decision

**Migration successful.** The application moved from Next.js 14.2.35 to the minimum stable Next.js release that clears every currently reported direct high Next.js advisory: **15.5.18**. `eslint-config-next` is aligned at 15.5.18. React and React DOM remain aligned at 18.3.1; ESLint remains 8.57.1. No source, runtime, Firebase, hosting, or infrastructure migration was required.

The original direct Next.js high finding is absent. Next.js remains a direct **moderate** audit result only because its bundled PostCSS is below 8.5.10. Repository audit totals improve from 31 to 29, with zero critical findings and high findings reduced from 7 to 4.

Recommendation: **GO to COMM-WA-004 staging provisioning**, subject to retaining the documented controls and reviewing the remaining non-Next high transitive findings during pilot operations.

## 2. Original advisory

At baseline, npm aggregated multiple direct high advisories against `next@14.2.35`. The high findings and patched thresholds included:

- GHSA-h25m-26qc-wcjf — unsafe React Server Component request deserialization / denial of service; affected Next `>=13.0.0 <15.0.8`.
- GHSA-q4gf-8mx6-v5v3 — Server Components denial of service; affected `>=13.0.0 <15.5.15`.
- GHSA-8h8q-6873-q5fj — Server Components denial of service; affected `>=13.0.0 <15.5.16`.
- GHSA-c4j6-fc7j-m34r — WebSocket-upgrade SSRF; affected `>=13.4.13 <15.5.16`.
- GHSA-36qx-fr4f-26g5 — Pages Router i18n middleware bypass; affected `>=12.2.0 <15.5.16`.

During candidate verification, npm exposed a newer follow-up advisory:

- GHSA-26hh-7cqf-hhc6 — App Router segment-prefetch middleware/proxy bypass, severity high, CVSS 7.5, affected `>=15.2.0 <15.5.18`.

This follow-up made 15.5.16 insufficient and established 15.5.18 as the first stable version outside all observed high Next ranges. The dependency path was direct: `app -> next`.

## 3. Vulnerability reachability assessment

The application uses the App Router and therefore React Server Components by default for files without `'use client'`. It has server-rendered layouts/pages alongside client components. This makes the Server Component denial-of-service class relevant at the framework request boundary even though the repository does not define custom server actions or deserialize arbitrary RSC payloads itself.

Reachability is reduced for several individual findings:

- No `middleware.ts`, proxy, redirects, rewrites, custom WebSocket upgrade handling, CSP nonce logic, i18n Pages Router, or remote image patterns exist.
- No `next/image`, custom image loader, Pages Router, custom `_app`, or custom `_document` exists.
- The App Router segment-prefetch class is framework-level and could become reachable through normal navigation, so it was not accepted as a mitigated risk.

Because the package was directly exposed to HTTP rendering and several advisories apply below the framework layer, upgrading was required despite limited use of the optional vulnerable features.

## 4. Current framework baseline

Before migration:

- Next.js / eslint-config-next 14.2.35.
- React / React DOM 18.3.1 installed.
- ESLint 8.57.1.
- TypeScript 5.6-compatible manifest.
- Node 22.18.0.
- App Router with static pages, client-authenticated screens, one dynamic agent route, and no route handlers or middleware.
- Firebase browser SDK initialization is imported only by client-side auth/data consumers; all Firebase keys are `NEXT_PUBLIC_*` browser configuration, not server secrets.
- `next.config.mjs` has no experimental or bundler options.
- `next dev`, `next build`, `next start`, and `next lint` scripts.

Baseline validation was green: typecheck, lint, application/Functions builds, 15 focused tests, and 6 rules tests.

## 5. Candidate versions evaluated

| Candidate | Result |
|---|---|
| Next 15.0.8 | Clears the earliest RSC advisory but remains inside later high ranges. Rejected. |
| Next 15.5.16 | Clears the original 14.x high ranges; candidate build/type/lint/tests passed, but post-install audit found GHSA-26hh-7cqf-hhc6 affecting `<15.5.18`. Rejected. |
| Next 15.5.18 | First stable release outside every high Next range reported during assessment. Selected. |
| Next 15.5.21 | Current newer 15.5 release and npm's broad recommendation, but not needed to satisfy the direct-high objective. Not selected under minimum-change policy. |
| Next 16.2.11 | Patched current major, but requires Node >=20.9 and ESLint >=9 / build-system changes. Not required. |

All selected packages are stable releases. No Next/React canary, beta, or RC was introduced.

## 6. Reason for target selection

Next 15.5.18 is the minimum stable target that:

- removes the original and follow-up direct high Next advisories;
- remains supported by the existing Node 22 runtime;
- accepts React and React DOM `^18.2.0`;
- accepts ESLint 8;
- preserves `next lint` for this migration;
- avoids the broader React 19, ESLint 9, flat-config, and Next 16 build-system migration.

## 7. Next.js 14 → 15 compatibility findings

The repository does not use `cookies()`, `headers()`, `draftMode()`, `generateMetadata`, `generateStaticParams`, route handlers, `next/server`, `next/headers`, `next/cache`, cache invalidation APIs, server actions, custom fetch caching, runtime declarations, or middleware. Therefore the Next 15 asynchronous request API changes require no source edits.

The sole dynamic route reads its company ID client-side rather than receiving an asynchronous server `params` prop. No synchronous dynamic API, async-params, Suspense, hydration, prerender, or client/server boundary warning appeared. Existing caching behavior is not relied upon for server fetches; browser Firestore calls occur in client components.

## 8. Next.js 15 → 16 compatibility findings

Stage B was assessed but not implemented. If later selected, Next 16 would require:

- Node >=20.9, already satisfied locally;
- ESLint >=9 and migration away from removed `next lint`, normally to flat config / ESLint CLI;
- review of Turbopack command defaults, although this repository has no custom webpack config;
- revalidation of async request APIs, middleware-to-proxy naming, caching/navigation defaults, and React behavior.

No Cache Components, Partial Prerendering, experimental flags, Turbopack customization, or other new behavior was enabled.

## 9. React migration decision

React and React DOM remain identically resolved at **18.3.1**. Next 15.5.18 declares support for React/React DOM `^18.2.0` as well as React 19, so a React major upgrade would add risk without being necessary. React type packages were unchanged.

## 10. ESLint migration decision

`eslint-config-next` was aligned to **15.5.18** while ESLint remains **8.57.1**. Next 15 supports the existing `.eslintrc.json` extending `next/core-web-vitals`, and final lint completes non-interactively with no warnings or errors.

`next lint` prints a deprecation notice because it will be removed in Next 16. A flat-config/CLI migration is unnecessary for the selected target and is deferred until a future framework/tooling block.

## 11. Node.js compatibility

Next 15.5.18 supports Node `^18.18.0 || ^19.8.0 || >=20.0.0`; local and Functions runtime Node 22 satisfy this. TypeScript 5.6 and current browser targets compile successfully. No engine, README, operating-system, or Functions runtime change was needed.

## 12. Firebase Hosting compatibility

`firebase.json` still has no Hosting target. The migration produces the normal `.next` server build and does not opt into static export. Firebase framework-aware Hosting remains a separate provisioning/billing decision and was neither configured nor tested. The Next upgrade does not change that existing limitation.

## 13. Changed files

- `app/package.json`: exact Next.js and eslint-config-next versions 15.5.18.
- `package-lock.json`: npm-generated Next 15.5.18, matching SWC and ESLint graph.
- `reports/COMM-WA-003C.md`: this assessment and validation report.

No Firebase manifest, Firebase lockfile version, application source, Next config, React manifest, ESLint config, runtime config, generated Functions output, or AVA OS file changed.

## 14. Codemods used

None. The repository inventory showed no affected APIs, and builds confirmed no source migration was necessary.

## 15. Source changes

None. Login, registration, dashboard, conversations, protected navigation, Firebase client initialization, authentication state, tenant isolation, webhook security, deterministic pilot behavior, and feature flags remain unchanged.

## 16. Audit before and after

| Severity | Before | After | Delta |
|---|---:|---:|---:|
| Critical | 0 | 0 | 0 |
| High | 7 | 4 | -3 |
| Moderate | 23 | 24 | +1 |
| Low | 1 | 1 | 0 |
| Total | 31 | 29 | -2 |

Post-migration `next@15.5.18` is direct moderate through bundled `postcss` (GHSA-qx2v-qp2m-jg93), not high. The original direct high advisories and GHSA-26hh-7cqf-hhc6 are absent.

Remaining high findings:

- `brace-expansion`, transitive, mixed development/tooling paths, GHSA-3jxr-9vmj-r5cp; fix available without a documented framework major, but outside this controlled migration.
- `glob`, transitive development tooling, GHSA-5j98-mcp5-4vw2; current graph reports a fix available.
- `js-yaml`, transitive tooling, GHSA-52cp-r559-cp3m; current graph reports a fix available.
- `undici`, transitive production browser Firebase SDK path, aggregate WebSocket/HTTP denial-of-service and injection advisories including GHSA-f269-vfmq-vjvj and GHSA-vxpw-j846-p89q; remediation is available through a later controlled frontend Firebase dependency refresh.

There are no critical findings. No claim of zero vulnerabilities is made.

## 17. Validation results

| Validation | Result |
|---|---:|
| `npm run typecheck` | PASS |
| `npm run lint --workspace app` | PASS; zero errors/warnings, deprecation notice only |
| `npm run build --workspace functions` | PASS |
| `npm run build --workspace app` | PASS on Next 15.5.18 |
| `npm test` | PASS, 15/15 |
| `npm run test:rules` | PASS, 6/6 |
| `npm audit --json` | 0 critical; no direct high Next finding |
| `npm ls next react react-dom eslint eslint-config-next` | Valid, aligned tree |
| `git diff --check` | PASS |

Build validation covers login, registration, dashboard, conversations, subscriptions, agents and dynamic agent routes. It produced no hydration, async params, synchronous dynamic API, Suspense, prerender, environment, or client/server-boundary failure. Focused tests made no real Meta, OpenAI, Google, or production Firebase calls.

## 18. Remaining risks

- Next remains moderate through bundled PostCSS. npm's suggested downgrade is not an acceptable remediation; monitor a supported Next patch that updates this dependency.
- The frontend Firebase SDK path retains high `undici` advisories and should receive a separate controlled dependency assessment.
- `next lint` is deprecated in Next 15 and must move to the ESLint CLI before Next 16.
- Hosting compatibility cannot be proven until the approved staging hosting model exists.
- Automated builds do not replace manual browser authentication/navigation checks.

## 19. Rollback procedure

Before commit:

```bash
git checkout -- app/package.json package-lock.json
git clean -f -- reports/COMM-WA-003C.md
npm install
npm run typecheck
npm run lint --workspace app
npm run build
```

No ESLint, Next config, React, or application source file needs restoration because none changed. If later committed, use `git revert <comm-wa-003c-commit>` and repeat install plus validation.

## 20. Local smoke-test checklist

Manual browser smoke testing was **not performed** in this block. Before staging deployment:

- Start local emulators and the app with documented environment values.
- Open `/login`; confirm form rendering, invalid credentials, and successful Firebase login.
- Open `/register`; confirm secure onboarding and repeated-registration handling.
- Confirm authenticated redirect/navigation to `/dashboard`.
- Navigate to `/conversations`, `/crm`, `/subscriptions`, and `/agents`.
- Log out and confirm protected navigation returns to authentication.
- Refresh each protected route and confirm auth state restoration.
- Attempt protected navigation while unauthenticated and confirm denial/redirect.
- Start without Firebase environment variables and confirm explicit local/emulator behavior without secret leakage.
- Confirm readiness reports the pilot disabled and no outbound automated reply is sent.
- Check browser console/network for hydration errors and unexpected external provider calls.

## 21. Final staging recommendation

**GO to the next controlled staging block, COMM-WA-004.** The direct high Next security gate is closed, there are no critical vulnerabilities, supported runtime and peer contracts are valid, and all automated regression gates pass. This is not authorization to deploy: provisioning and end-to-end validation must remain controlled and must include the smoke checklist and remaining-risk review.

## 22. Recommended next block

**COMM-WA-004 — First Pilot Staging Provisioning and End-to-End Validation.** Provision only the approved isolated Firebase staging resources, configure managed secrets without committing values, validate hosting/runtime compatibility, execute browser authentication/navigation smoke tests, and verify webhook/pilot behavior with controlled non-customer data and explicit rollback checkpoints.

No deploy, Firebase project creation, Meta configuration, commit, push, or AVA OS modification was performed.

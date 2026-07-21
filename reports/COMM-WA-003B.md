# COMM-WA-003B — Critical Dependency Remediation Assessment

Date: 2026-07-21  
Repository: `whatsapp-automation` (`/Users/janarroyo/Desktop/watsapp aut`)  
Branch: `develop`  
Baseline: `3d29518 chore(whatsapp): upgrade Next.js security baseline`

## 1. Executive decision

**Firebase dependency remediation: PASS.** The smallest compatible Firebase Admin major, `firebase-admin@12.0.0`, removes the legacy Firestore 6 / google-gax 3 path that pinned vulnerable `protobufjs@7.2.4`. Refreshing the permitted transitive resolution produces one deduplicated `protobufjs@7.6.5`, and the critical protobufjs audit entry is gone from both production and development graphs.

`firebase-functions` remains at installed version 4.9.0 because its peer contract explicitly accepts Firebase Admin 12. Node 22 and the existing first-generation Functions API remain supported. No Firebase CLI, runtime, Next.js, React, frontend dependency, feature, infrastructure, or deployment change was made.

Staging decision: **NO-GO pending COMM-WA-003C.** The Firebase critical gate is closed, but the direct high-severity Next.js finding remains and requires the separately authorized major migration assessment specified by the task.

## 2. Vulnerable dependency path before

The baseline installed two protobufjs versions:

- `protobufjs@7.6.4`, deduplicated across `firebase-functions`, Firestore/proto-loader, Firebase CLI tooling, and rules-test tooling.
- `protobufjs@7.2.4`, installed under `google-gax@3.6.1`.

The critical production path was:

```text
functions
└─ firebase-admin@11.11.1
   └─ @google-cloud/firestore@6.8.0
      └─ google-gax@3.6.1
         └─ protobufjs@7.2.4
```

The root `protobufjs@7.6.4` was also within the current advisory aggregate range. The path was production-relevant because Firebase Admin's Firestore client is loaded by deployed Functions, although exploitability requires attacker-influenced protobuf schema/descriptors or affected conversion/parsing behavior; normal Firestore document values are not equivalent to loading an arbitrary schema. Given critical RCE/prototype-pollution classifications, dependency-path removal was required rather than relying on reduced reachability.

## 3. Advisory details and exploitability

The npm audit entry for `protobufjs` was critical and aggregated these relevant advisories:

- GHSA-h755-8qp9-cq85, prototype pollution, critical, affected `>=7.0.0 <7.2.5`.
- GHSA-xq3m-2v4x-88gg, arbitrary code execution, critical, affected `<7.5.5`.
- GHSA-66ff-xgx4-vchm, code injection through bytes defaults, high, affected `<=7.5.5`.
- GHSA-75px-5xx7-5xc7, code-generation gadget after prototype pollution, high, affected `<=7.5.5`.
- GHSA-jvwf-75h9-cwgg and GHSA-685m-2w69-288q, denial-of-service vectors, high, affected `<=7.5.5`.
- GHSA-wcpc-wj8m-hjx6, unbounded Any expansion denial of service, high, affected `<=7.6.0`.
- Later moderate advisories extended through 7.6.4, including GHSA-j3f2-48v5-ccww.

The effective patched resolution for this dependency graph is `protobufjs@7.6.5`; npm audit no longer reports the package.

## 4. Candidate Firebase versions evaluated

| Candidate | Node contract | Firestore dependency | Functions 4.9 peer | Decision |
|---|---|---|---|---|
| Admin 11.11.1 | Existing | Firestore 6.8 / google-gax 3.6.1 pins protobufjs 7.2.4 | Yes | Rejected: vulnerable path remains. |
| Admin 12.0.0 | Node >=14 | `@google-cloud/firestore ^7.1.0`; resolves Firestore 7.11.6 / google-gax 4.6.1 | Yes (`^12.0.0`) | Selected: first compatible Admin major and secure protobuf resolution. |
| Admin 12.7.0 | Node >=14 | Newer 12.x endpoint | Yes | Not selected: larger than necessary and still reported with unrelated moderate findings. |
| Admin 13.x | Node >=18 | Newer major contracts | No; Functions 4.9 does not accept 13 | Rejected: requires Functions upgrade and broader migration. |
| Admin 14.2.0 | Node >=22 | Current major | No; requires newer Functions | Rejected: npm's broad audit suggestion exceeds minimum critical-remediation scope. |

`firebase-functions@4.9.0` declares peer support for Admin 10, 11, or 12. Its direct `protobufjs ^7.2.2` range resolves safely to 7.6.5, so upgrading Functions was unnecessary. `firebase-tools@15.24.0` was not changed.

## 5. Selected minimum-safe versions

- `firebase-admin`: manifest and installed version **12.0.0** (exact).
- `firebase-functions`: manifest remains `^4.5.0`; installed version remains **4.9.0**.
- `protobufjs`: one installed transitive version, **7.6.5**.
- `firebase-tools`: unchanged at installed **15.24.0**.

No override and no direct protobufjs dependency was added.

## 6. Node/runtime compatibility decision

- Local Node: 22.18.0.
- `functions/package.json` engine: Node 22, unchanged.
- `firebase.json`: no conflicting explicit runtime; Functions source remains `functions`.
- Admin 12.0.0 requires Node >=14.
- Functions 4.9.0 requires Node >=14.10.
- Firebase CLI 15.24.0 and emulator tests execute successfully on Node 22.

Therefore the existing Node 22 runtime is stricter than both selected SDK minimums and needed no configuration or README change. The project continues using first-generation regional `functions.https.onRequest` handlers; no Functions-generation migration occurred.

## 7. Changed files

- `functions/package.json`: exact Admin upgrade from `^11.11.0` to `12.0.0`.
- `package-lock.json`: npm-generated Firebase/Google dependency graph and protobufjs 7.6.5 resolution; also retains COMM-WA-003A Next changes.
- `app/.eslintrc.json`: minimal `next/core-web-vitals` configuration.
- `app/src/app/layout.tsx`: removed redundant synchronous Tailwind CDN and inline configuration scripts.
- `reports/COMM-WA-003B.md`: this report.

The committed COMM-WA-003A Next.js versions and report remain preserved. AVA OS was not modified.

## 8. Source compatibility corrections

No Firebase source correction was required. Existing namespace imports and APIs compile against Admin 12:

- `admin.initializeApp()` / `admin.apps`;
- Auth token verification;
- Firestore collections, transactions, batch-compatible types, `Timestamp`, and `FieldValue.serverTimestamp()`;
- HTTPS request/response handlers and logger APIs;
- integration-secret Firestore access;
- webhook signature and idempotency flows.

The module system and generated Functions output were not edited.

The only source change removes browser-loaded Tailwind scripts. Tailwind is already installed and compiled through PostCSS, and the referenced `slate-900` and `slate-950` values are standard Tailwind colors, so this removes a synchronous third-party runtime script without changing intended styling.

## 9. ESLint configuration

Added the smallest legacy configuration compatible with Next.js 14.2.35:

```json
{
  "extends": ["next/core-web-vitals"]
}
```

The first non-interactive run found one `@next/next/no-sync-scripts` error in the root layout. Removing the redundant CDN scripts resolved it. Final lint result: no warnings or errors. No rules were disabled and no broad formatting change was performed.

## 10. Exact validation results

| Command/check | Result |
|---|---:|
| `npm run typecheck` | PASS — app and Functions TypeScript checks. |
| `npm run lint --workspace app` | PASS — non-interactive, zero warnings/errors. |
| `npm run build` | PASS — Functions TypeScript build and Next.js 14.2.35 production build. |
| `npm test` | PASS — 15/15 tests. |
| `npm run test:rules` | PASS — 6/6 Firestore emulator rule tests. |
| `npm ls firebase-admin firebase-functions protobufjs --all` | PASS — valid, deduplicated tree. |
| `npm explain protobufjs` | PASS — all paths resolve 7.6.5. |
| `npm audit --json` / `npm audit` | PASS for the critical objective — zero critical findings. |
| Lockfile integrity scan | PASS — v3, public npm registry only, no Git/local/private sources. |
| `git diff --check` | PASS. |

The focused suite explicitly confirms invalid-token rejection, cross-tenant and company-ID spoof rejection, role rejection, transactional/idempotent onboarding, phone-number-ID tenant resolution, duplicate-message idempotency, disabled-pilot outbound suppression, Meta signature validation, sanitized provider errors, and no real provider request. No test contacted Meta, OpenAI, Google, or a production Firebase project.

## 11. npm audit before and after

| Severity | Before | After | Delta |
|---|---:|---:|---:|
| Critical | 1 | 0 | -1 |
| High | 13 | 7 | -6 |
| Moderate | 20 | 23 | +3 |
| Low | 1 | 1 | 0 |
| Total | 35 | 31 | -4 |

The severity redistribution results from the new Firebase/Google graph and current advisory metadata. Most importantly, neither `protobufjs` nor `protobufjs-cli` appears in the post-upgrade audit, and no new critical production vulnerability was introduced.

## 12. Remaining critical/high vulnerabilities

Critical: **none**.

High findings remain in:

- direct `next@14.2.35`, with npm proposing Next 16.2.11; migration is explicitly outside COMM-WA-003B;
- direct development `eslint-config-next@14.2.35` through its Next ESLint plugin / `glob` chain;
- transitive `brace-expansion`, `js-yaml`, and frontend Firebase `undici` paths.

Firebase Admin 12 is now classified moderate rather than high, through Storage/UUID-related paths. Google Firestore/google-gax findings are moderate in the selected graph. These findings remain real and should be assessed in later narrow upgrades; none recreates the critical protobufjs production path.

## 13. Rollback procedure

Before commit, restore tracked COMM-WA-003B files with the Git version available in this repository:

```bash
git checkout -- functions/package.json package-lock.json app/src/app/layout.tsx
```

Remove the newly added ESLint configuration and report only if a complete block rollback is intended:

```bash
git clean -f -- app/.eslintrc.json reports/COMM-WA-003B.md
npm install
```

This restores the lockfile to the committed COMM-WA-003A baseline at the start of this block. If the block is later committed, use `git revert <comm-wa-003b-commit>` followed by install and full validation. No runtime configuration or generated output changed.

## 14. Go/no-go for Firebase staging

**NO-GO for staging provisioning at this point.** COMM-WA-003B's Firebase critical vulnerability criterion is satisfied, dependency resolution is valid, runtime compatibility is proven, and all regression checks pass. However, the repository-level security gate still includes a direct high-severity Next.js finding that cannot be resolved within the authorized Next 14 scope.

## 15. Recommended next block

**COMM-WA-003C — Next.js Major Security Migration Assessment.** Assess the smallest supported Next.js major that clears the current direct high advisories, including React peer requirements, App Router/server-component behavior, lint migration, build/runtime contracts, and a controlled rollback. Do not provision staging until that assessment establishes an acceptable security and compatibility gate.

No deploy, Firebase staging provisioning, Meta configuration, commit, or push was performed.

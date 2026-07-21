# COMM-WA-003A — Controlled Dependency Security Upgrade

Date: 2026-07-21  
Repository: `whatsapp-automation` (`/Users/janarroyo/Desktop/watsapp aut`)  
Branch: `develop`  
Baseline: `a764094 feat(whatsapp): prepare controlled pilot activation`

## 1. Executive decision

The controlled same-major upgrade is technically successful: Next.js and its ESLint configuration were upgraded to the latest stable 14.2 release, the application and functions compile, focused tests pass, Firestore rules tests pass, React was not changed, and no application compatibility edits were required.

Security gate: **NO-GO for Firebase staging provisioning under the strict COMM-WA-003A acceptance criterion.** The upgrade removes the critical finding attributed to Next.js 14.2.5, but npm currently still classifies Next.js 14.2.35 as high severity and offers only a Next.js 16 major upgrade as remediation. A transitive critical `protobufjs` finding through `firebase-admin` also remains and requires a separately reviewed `firebase-admin` major upgrade. Both are outside this block's authorized scope.

## 2. Previous versions

- `next`: 14.2.5
- `eslint-config-next`: 14.2.5
- Installed `react`: 18.3.1 (manifest `^18.2.0`)
- Installed `react-dom`: 18.3.1 (manifest `^18.2.0`)
- Node.js: 22.18.0
- npm: 10.9.3
- Lockfile: npm lockfile version 3

## 3. Selected versions

- `next`: **14.2.35**, exact version
- `eslint-config-next`: **14.2.35**, exact version
- `react`: unchanged at 18.3.1 installed
- `react-dom`: unchanged at 18.3.1 installed

Registry metadata confirmed that 14.2.35 is the latest stable release in the permitted 14.2 line, supports Node.js >=18.17.0, and accepts React/React DOM `^18.2.0`. Next.js 15/16 was not introduced.

## 4. Warning addressed

The baseline `next@14.2.5` package was deprecated by npm because of known security vulnerabilities and was classified as a direct critical vulnerability. Upgrading to 14.2.35 removes that critical Next.js result and reduces the full-workspace audit from 38 to 35 findings. It does not eliminate all current Next.js advisories: 14.2.35 remains a direct high-severity result in the current npm advisory database.

No `next.config.mjs` warnings or deprecated experimental options required changes. The existing App Router, Firebase authentication boundaries, and client components built without compatibility errors.

## 5. Files changed

- `app/package.json`: pinned `next` and `eslint-config-next` to 14.2.35.
- `package-lock.json`: refreshed Next.js, SWC, ESLint configuration, and their required transitive dependency records and integrity hashes.
- `reports/COMM-WA-003A.md`: this execution report.

No AVA OS files, application source files, generated `functions/lib` files, README, React manifests, TypeScript configuration, or Firebase configuration were changed.

## 6. Compatibility changes

None. The production build completed with all existing routes, and no hydration, App Router, client/server boundary, image, redirect, header, or Firebase-auth compatibility change was necessary.

The lockfile contains one installed Next.js version (14.2.35), React and React DOM remain 18.3.1, all resolved package URLs use the public npm registry, and no Git, local-file, link, private-registry, or credential-bearing dependency source was introduced. Next's platform-specific SWC optional packages resolve to the versions declared by Next.js 14.2.35.

## 7. Validation results

| Validation | Result | Notes |
|---|---:|---|
| `npm run typecheck` | PASS | App and functions TypeScript validation passed. |
| `npm run build` | PASS | Functions compiled; Next.js 14.2.35 production build and static generation completed for 11 routes. |
| `npm test` | PASS | 15/15 focused COMM-WA-002 and COMM-WA-003 tests passed; no external API calls. |
| `npm run test:rules` | PASS | 6/6 Firestore emulator rules tests passed; expected permission-denied logs came from negative cases. |
| `npm run lint --workspace app` | BLOCKED | `next lint` opens the interactive first-time ESLint configuration prompt because the repository has no ESLint config. This is a pre-existing tooling gap; adding a new lint policy was outside this dependency-only block. |
| Lockfile integrity review | PASS | Lockfile v3; one Next version; React unchanged; no non-registry/local resolved sources. |

The application build provides the compatibility evidence that the upgrade did not introduce a compile-time or Next.js route-generation regression. Lint remains an incomplete validation and must be made non-interactive in a separate tooling change.

## 8. Audit before and after

Full-workspace `npm audit --json` results:

| Severity | Before | After | Delta |
|---|---:|---:|---:|
| Critical | 2 | 1 | -1 |
| High | 15 | 13 | -2 |
| Moderate | 20 | 20 | 0 |
| Low | 1 | 1 | 0 |
| Total | 38 | 35 | -3 |

Relevant direct results after the upgrade:

- `next@14.2.35`: high; npm proposes `next@16.2.11`, a forbidden major upgrade for this block.
- `firebase-admin@11.11.1`: high; remediation reported as `firebase-admin@14.2.0`, a major upgrade outside scope.
- `eslint-config-next@14.2.35`: high in the development toolchain; npm proposes 16.2.11, outside the permitted Next 14.2 line.
- `protobufjs`: critical and transitive through the Firebase Admin dependency chain; npm associates remediation with the `firebase-admin` major upgrade.

Other high transitive findings include the Firebase/Google chain and development or indirect packages such as `brace-expansion`, `glob`, `js-yaml`, `linkify-it`, `protobufjs-cli`, and `undici`. No `npm audit fix --force` was run.

## 9. Remaining risks and blockers

1. The permitted Next.js 14.2 line has no release newer than 14.2.35, while the current audit still reports a high-severity direct Next.js vulnerability. Eliminating it requires an explicitly authorized major-version compatibility block or a documented, time-bounded security exception after reviewing actual exploitability.
2. The production Firebase Admin chain retains a critical transitive `protobufjs` finding and high findings. Remediation requires a controlled Firebase Admin major upgrade with functions and emulator regression testing.
3. Lint cannot run unattended until an ESLint configuration is deliberately selected and committed. This is not evidence of a Next.js runtime failure, but it prevents a completely green quality gate.
4. Audit findings are time-dependent. Re-run the audit immediately before any pilot provisioning or deployment decision.

No real credentials were used or added. No deploy, commit, or push was performed.

## 10. Rollback procedure

Before these working-tree changes are committed, restore the dependency files with the repository's supported Git command:

```bash
git checkout -- app/package.json package-lock.json
```

The report is documentation and can remain. If the dependency upgrade is later committed, use a normal revert so history remains auditable:

```bash
git revert <dependency-upgrade-commit>
npm install
npm run typecheck
npm test
npm run build
```

No source compatibility files need rollback because none were changed.

## 11. Firebase staging recommendation

**Do not provision Firebase staging yet under the strict security gate.** Preserve this same-major upgrade, then authorize a narrowly scoped follow-up security decision before staging:

1. Evaluate and implement the supported Next.js major upgrade needed to clear the current direct high finding, or approve a documented temporary exception based on route-level exploitability and compensating controls.
2. Upgrade `firebase-admin` in a separate controlled block to address its critical/high dependency chain.
3. Add a non-interactive ESLint configuration and make lint part of the repeatable gate.
4. Re-run typecheck, lint, build, focused tests, Firestore rules tests, and full production audit; proceed to COMM-WA-003 staging only when the agreed security threshold is met.


# COMM-WA-003 — Controlled Pilot Activation

**Status:** Implementation complete; external staging activation pending

**Branch:** `develop`

**Baseline:** `af625e0` (`feat(whatsapp): establish secure commercial foundation`)

**Validation date:** 2026-07-21

## 1. Executive decision

The repository is technically prepared for one controlled staging pilot, with all pilot and outbound flags disabled by default. The automated code, rules, test, and build gates pass. The current decision is **NO-GO for connecting a Meta test number until the manual external configuration and activation checklist are completed**. Once those gates are evidenced, the recommendation becomes a limited **GO for one Meta test number in staging only**.

No Firebase/Meta project was assumed or created. No deployment, commit, push, real credential, production identifier, real customer data, billing provider, campaign, bulk messaging, autonomous AI, or AVA OS integration was performed.

## 2. Changed files

### Environment and Firebase readiness

- `.env.example`, `app/.env.example`, `functions/.env.example`
- `.firebaserc`, `.firebaserc.example`, `.gitignore`
- `firebase.json`, `package.json`, `package-lock.json`, `functions/package.json`
- `scripts/bootstrap-staging-pilot.js`

### Pilot runtime

- `functions/src/firebaseRuntime.ts`
- `functions/src/pilot.ts`
- `functions/src/pilotMessageProcessor.ts`
- `functions/src/readiness.ts`
- `functions/src/whatsappProvider.ts`
- `functions/src/index.ts`
- `functions/src/whatsapp.ts`
- `functions/src/companyHelpers.ts`
- `functions/src/onboarding.ts`
- Regional endpoint adoption in agent, CRM, subscription, and onboarding functions

### Data access and visibility

- `firestore.rules`
- `app/src/app/conversations/page.tsx`

### Tests and operations

- `test/firestore.rules.test.js`
- `functions/test/pilot.test.js`
- `docs/pilot/PRIVACY_CHECKLIST.md`
- `docs/pilot/ROLLBACK_RUNBOOK.md`
- `docs/pilot/PILOT_ACTIVATION_CHECKLIST.md`
- `README.md`

## 3. Staging architecture

The environment contract uses `development`, `staging`, and `production`. Versioned files contain public configuration templates, safe demo project IDs, names of managed secrets, and placeholders only. `.gitignore` excludes local environment files, service-account files, keys, logs, build output, emulator state, and generated Functions output.

Functions use `FUNCTIONS_REGION` with `europe-west1` as the documented safe default. The app and Functions URLs are independently configured. The committed Firebase default is the emulator-only `demo-whatsapp-development`; a real staging alias must be added with `firebase use --add` and must not be committed as a production identifier.

Firebase framework Hosting is intentionally not configured. The dynamic Next.js app requires an explicit hosting/billing decision; Firebase CLI framework Hosting cannot be silently enabled as part of this block. This is an activation blocker for the frontend URL, not a backend/rules test blocker.

## 4. Firebase readiness

`firebase.json` now declares Functions, Firestore rules, Firestore indexes, and Auth/Firestore/Functions emulators. Repository-local Firebase CLI `15.24.0` and `@firebase/rules-unit-testing` `5.0.1` are locked as development dependencies.

The bootstrap script requires Admin SDK credentials supplied outside source control, refuses any environment other than explicit staging, rejects production-like project IDs, requires an already securely onboarded owner, is idempotent, never prints secrets, and leaves outbound and automatic replies disabled.

## 5. WhatsApp pilot flow

1. Meta GET verification checks the server webhook verify token.
2. POST requests require a valid `X-Hub-Signature-256` HMAC over the raw body.
3. The phone-number ID is extracted only from Meta webhook metadata.
4. The server resolves exactly one tenant from the stored phone-number ID; request/query `companyId` is never accepted.
5. The provider message ID is atomically claimed before processing.
6. Text is sanitized and persisted under `companies/{companyId}/whatsappThreads/{contact}/messages/{providerMessageId}` with tenant, provider, direction, type, status, processing, timestamp, and safe audit fields.
7. The thread summary powers the authenticated `/conversations` view.
8. A fixed acknowledgement can be sent only when every outbound pilot gate is enabled.
9. Provider response IDs/statuses are captured where available; failures are reduced to safe codes/statuses.

No AI model participates in this flow. `aiRepliesEnabled` defaults to false and has no autonomous implementation.

## 6. Feature flags and emergency stop

Server-owned `companies/{companyId}/pilot/config` contains:

- `enabled`
- `whatsappEnabled`
- `outboundEnabled`
- `automaticRepliesEnabled`
- `aiRepliesEnabled`

Secure onboarding creates all flags as false. The staging bootstrap enables the tenant and WhatsApp mapping but deliberately leaves outbound, automatic, and AI replies false. Firestore clients—including owners—cannot change these flags.

Setting `outboundEnabled=false` stops both automated acknowledgements and authenticated manual/tool WhatsApp sends. Inbound messages can still be recorded. Setting `enabled=false` and `whatsappEnabled=false` disables the tenant pilot. Token revocation and webhook removal provide provider-level containment.

## 7. Tests and exact results

- Dependency installation: passed; 1,386 packages installed from the existing workspaces plus the two requested test tools. npm reported upstream deprecation notices and a known security warning for the pre-existing Next.js `14.2.5`; no unrelated framework upgrade was performed.
- App and Functions TypeScript: `npm run typecheck` passed.
- COMM-WA-002 plus COMM-WA-003 Functions tests: `npm test` passed — **15 passed, 0 failed**.
- Functions build: passed.
- App production build: passed; 11 routes generated, including `/conversations`.
- Firestore emulator rules: `npm run test:rules` passed — **6 passed, 0 failed** using demo project `demo-whatsapp-rules`, Java 23, and Firestore emulator `1.21.0`.
- No test contacted Meta or sent a real WhatsApp message; provider calls were mocked.
- `git diff --check`: recorded after final report creation.
- `git status --short` and `git diff --stat`: recorded in the final handoff.

Coverage includes tenant resolution, unknown phone number, inbound sanitization/persistence contract, message deduplication, disabled pilot, deterministic acknowledgement, invalid signature, sanitized provider failure, sanitized readiness response, COMM-WA-002 authentication/authorization cases, cross-tenant Firestore denial, protected roles/company IDs, subscription/integration/feature-flag denial, audit-log denial, and integration-secret denial.

## 8. Privacy and rollback controls

The privacy checklist defines minimized pilot data, permitted purpose, tenant staff access, a recommended 30-day staging retention maximum, prohibited sensitive test data, disable procedure, and verified recursive deletion responsibility. It is an engineering checklist, not legal advice.

The rollback runbook defines layered containment: disable automatic/AI replies, block all outbound traffic, disable the tenant, revoke/rotate Meta credentials, remove/change the webhook, restore reviewed Functions/frontend releases, preserve or recursively delete pilot data, and verify that no outbound attempt occurs after the stop timestamp.

## 9. External manual configuration still required

1. Create a dedicated staging Firebase project and add alias `staging` with `firebase use --add`.
2. Review/accept Functions and frontend hosting billing implications; approve and configure a staging frontend host.
3. Register the Firebase web app and place only its public values in the staging app environment.
4. Configure non-secret Functions values: environment, region, staging URL, Meta App ID, and WABA ID.
5. Configure managed secrets `META_WEBHOOK_VERIFY_TOKEN` and `META_APP_SECRET`.
6. Register one Meta Cloud API test number and obtain a temporary staging access token.
7. Register one owner, complete secure onboarding, and run the staging bootstrap with authorized Admin SDK credentials.
8. Deploy rules/indexes, Functions, and the separately approved frontend host in the documented order.
9. Configure and verify the Meta callback URL, subscribe to message/status events, and execute the activation checklist.

## 10. Remaining blockers

- No staging Firebase or Meta resource exists in repository evidence.
- Frontend staging hosting/provider and billing decision is not approved or configured.
- Managed secret provisioning and rotation have not been performed.
- No real Meta sandbox webhook or test-number rehearsal has occurred.
- App Check, rate limiting, payload schemas/size limits, abuse monitoring, alert destinations, backup/restore rehearsal, and formal privacy/legal approval remain future production work.
- Next.js `14.2.5` has an upstream security warning and must be upgraded in a separately controlled dependency block before any broader exposure.
- The deterministic response is intentionally minimal; support hours, handoff, and business-specific copy need pilot-owner approval.

## 11. Go/no-go recommendation

**Current: NO-GO.** Do not connect a Meta test number yet because external staging resources, secrets, hosting, and checklist evidence are absent.

**Conditional: GO for one staging Meta test number only** after every activation checklist gate is checked, the emergency stop is rehearsed, and `aiRepliesEnabled` remains false. This is not approval for production, real customers, campaigns, bulk messages, autonomous AI, or more than one pilot tenant.

## 12. Proposed next block

`COMM-WA-004 — First Pilot End-to-End Validation`

That block should link the approved staging resources, configure managed secrets, deploy reviewed artifacts, validate one signed inbound event and one deterministic reply against the Meta test number, exercise duplicate/signature/provider-failure/emergency-stop scenarios, capture evidence, and return to all outbound flags disabled after the test window.

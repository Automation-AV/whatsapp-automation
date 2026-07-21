# COMM-WA-002 — Secure Commercial Foundation

## Status

Implemented for local validation. No deployment, commit, push, production credentials, billing provider, or AVA OS integration was performed.

## Security decisions

- CRM, agent, subscription, and tool HTTP functions verify Firebase ID tokens and load the caller profile server-side.
- `uid`, `companyId`, and `role` come from verified server state. A supplied mismatched `companyId` is rejected with 403 and is never used for data access.
- CRM access is limited to owner, admin, manager, and agent. Agent writes require owner, admin, or manager. Subscription updates require owner or admin.
- Tool calls use a closed per-tool role allowlist. Unknown tools are rejected.
- Email registration now creates the Firebase user and invokes atomic server onboarding. The transaction assigns a new company and owner profile, while repeat calls return the existing profile.
- Firestore clients cannot create or change companies, profiles, roles, tenant IDs, integration secrets, subscriptions, audit logs, webhook markers, or server-managed integration data.
- WhatsApp and Google tokens moved to the server-only `integrationSecrets/{companyId}` document. Company documents retain only non-secret enablement and provider identifiers.
- The Meta webhook supports GET verification, validates POST HMAC signatures with timing-safe comparison, and atomically claims message IDs before minimal persistence.

## Changed files

- Backend authentication/authorization: `functions/src/auth.ts`
- CRM, agent, subscription, onboarding, and tool endpoints: `functions/src/*Function.ts`, `functions/src/agentFunction.ts`, `functions/src/onboarding.ts`, `functions/src/index.ts`
- Server-only secrets: `functions/src/integrationSecrets.ts`, `functions/src/whatsapp.ts`, `functions/src/googleCalendar.ts`, `functions/src/types.ts`
- Webhook security: `functions/src/webhookSecurity.ts`, `functions/src/index.ts`
- Frontend authenticated client and secure onboarding: `app/src/lib/*Service.ts`, `app/src/lib/apiClient.ts`, `app/src/lib/auth.ts`, `app/src/lib/userService.ts`, and affected pages
- Firestore authorization: `firestore.rules`
- Focused security tests: `functions/test/security.test.js`

## Validation

- App TypeScript check: passed (`tsc --noEmit`).
- App production build: passed (`next build`).
- Functions TypeScript build: passed (`tsc`).
- Focused security tests: 7 passed, 0 failed.
- Whitespace/diff check: passed.
- Firestore emulator rules tests: not run; the extracted project does not include Firebase CLI or `@firebase/rules-unit-testing`. This remains a production-readiness gap.

## Remaining production blockers

- Configure Firebase Functions environment secrets for `META_APP_SECRET` and `META_WEBHOOK_VERIFY_TOKEN`.
- Populate `integrationSecrets/{companyId}` through a controlled server/admin process; no browser management flow is provided.
- Add App Check, CORS/origin policy, rate limiting, request schemas, payload size limits, and abuse monitoring.
- Add emulator-backed end-to-end tests for Firestore rules, onboarding concurrency, and HTTP endpoints.
- Define retention/deletion, privacy/consent, support, incident response, backup/restore, and rollback procedures.
- Validate Meta app configuration, production webhook delivery, WhatsApp template/opt-in policy, and provider failure behavior.
- Replace the temporary manual plan selector before any paid billing claim; COMM-WA-002 does not add billing.

## Recommended COMM-WA-003

`COMM-WA-003 — Controlled Pilot Activation` should configure one pilot tenant, provision secrets server-side, add emulator and provider-contract integration tests, establish operational/privacy/rollback checklists, add rate limiting and monitoring, and perform a controlled end-to-end Meta sandbox rehearsal before activation.

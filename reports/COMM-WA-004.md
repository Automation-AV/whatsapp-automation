# COMM-WA-004 — First Pilot Staging Provisioning and End-to-End Validation

Date: 2026-07-22  
Repository: `whatsapp-automation`  
Branch: `develop`  
Baseline: `3debd0f chore(whatsapp): migrate Next.js to secure 15.x baseline`

## 1. Executive decision

**Provisioning status: PARTIAL / NO-GO.** The isolated Firebase project exists and the local release baseline passes. Repository staging safeguards and Secret Manager bindings were prepared, but no Firebase service, secret, rule, index, Function, Hosting target, synthetic record, or Meta integration was deployed.

Deployment stopped at the required gate because the security changes are intentionally uncommitted and the guard requires a clean `develop`; Codex is prohibited from committing or pushing. Hosting also has no approved/configured deployment architecture. The next block is **COMM-WA-004R — Staging Provisioning Remediation** after operator review and commit.

## 2. Repository baseline

- Clean baseline before COMM-WA-004: `develop` at `3debd0f`, synchronized with `origin/develop`.
- Remote: Automation A&V WhatsApp Automation repository only.
- Node 22.18.0; npm 10.9.3; Firebase CLI 15.24.0.
- Next 15.5.18; React/React DOM 18.3.1.
- Firebase Admin 12.0.0; Firebase Functions 4.9.0, first generation.
- Baseline typecheck, lint, app/Functions build, 15 tests, and 6 rules tests passed.

## 3. Staging Firebase project ID

`aut-whatsapp-staging`, display name `Aut WhatsApp Staging`. Firebase CLI confirmed it is the sole project visible to the authorized account. Project number and billing identifiers are intentionally omitted.

## 4. Project alias

Repository alias `staging` now resolves to `aut-whatsapp-staging`. The emulator-only default remains `demo-whatsapp-development`; deployment commands must use `--project staging`.

## 5. Selected regions

- Functions: `europe-west1`, existing code default.
- Firestore: operator-confirmed `europe-west1`, not yet created or independently verified.
- Hosting: no region because no Hosting architecture exists.

Firestore location is permanent after creation; creation remains a human-gated console action.

## 6. Billing status

Operator reports billing attached. No billing account identifier was requested, printed, or stored. Billing was not independently queried. Functions, Secret Manager, build/artifact services, Hosting, and Meta egress may incur charges; no free-tier claim is made.

## 7. Enabled services

Not enabled or verified in this run. Required future services are Email/Password Firebase Authentication, Firestore, Functions, Secret Manager, and the APIs transitively required by deployment/build. Hosting service selection is pending. Anonymous and social authentication remain out of scope.

## 8. Deployment architecture

Deployable repository targets:

- Firestore rules;
- one Firestore composite index;
- first-generation regional HTTPS Functions.

Authentication provider/database creation require console actions. Hosting is not deployable: there is no `hosting` section, static export, App Hosting configuration, or reviewed framework-aware integration. The guard explicitly refuses Hosting until configured.

## 9. Deployed Functions names

None. Planned existing exports include health/readiness, webhook, onboarding, CRM, agent, subscription, and tool endpoints. No generated Next.js server Function exists.

## 10. Hosting URL

Not available. Hosting was not configured or deployed.

## 11. Webhook callback URL

Not available. It must be derived from the actual deployed `whatsappWebhook` Function in `europe-west1`; no URL was invented.

## 12. Secret names

Prepared explicit first-generation Functions bindings:

- `META_ACCESS_TOKEN`;
- `META_APP_SECRET`;
- `META_WEBHOOK_VERIFY_TOKEN`.

No secret value was requested or configured. WhatsApp access-token runtime lookup now uses `META_ACCESS_TOKEN`; the bootstrap no longer accepts or stores it in Firestore. Meta App ID and WABA ID remain non-secret backend configuration. AI and Calendar secrets remain unconfigured because those features are disabled.

## 13. Synthetic tenant

Not created. The bootstrap was hardened to exclude access tokens and leave `enabled=false`, `outboundEnabled=false`, `automaticRepliesEnabled=false`, and `aiRepliesEnabled=false`.

## 14. Synthetic user

Not created. No identifier or password exists.

## 15. Deployment command log

Read-only commands executed:

- `npx firebase login:list`;
- `npx firebase projects:list`.

No `firebase deploy`, service enablement, database creation, secret creation, bootstrap, or message-send command ran. Guarded commands are documented under `docs/staging/` and default to refusal.

## 16. Firestore validation

Local emulator rules tests pass 6/6. Rules deny unauthenticated/cross-tenant access and keep server-managed records non-writable by clients. Remote rules, indexes, database existence/location, and authenticated staging behavior are unverified.

## 17. Authentication validation

Local security tests pass. Remote Email/Password provider, synthetic user login, refresh/logout, and browser route behavior are unverified.

## 18. Webhook verification evidence

Local focused tests verify GET challenges and invalid POST signatures. No remote endpoint or Meta console evidence exists.

## 19. Inbound message evidence

Local tests verify tenant resolution, sanitized persistence, and disabled-pilot suppression. No real Meta test message was sent.

## 20. Idempotency evidence

Local duplicate-ID tests pass. Remote Firestore/Meta idempotency remains unverified.

## 21. Outbound deterministic reply evidence

Local deterministic-reply behavior passes. No outbound provider call occurred; remote evidence is pending.

## 22. Negative security tests

Local tests cover missing/malformed bearer tokens, cross-tenant and body-spoof rejection, role rejection, invalid webhook signatures, duplicate IDs, unknown phone IDs, disabled pilot/outbound behavior, and sanitized provider errors. Remote negative tests were not run.

## 23. Logs and observability

No remote logs exist. Current code uses structured event names and avoids logging secrets/raw provider failures. Staging verification must inspect Functions logs for request/correlation metadata and confirm absence of authorization headers, tokens, full message bodies, and passwords.

## 24. Cost controls

Staging is isolated and contains no scheduled Functions or configured minimum instances. Budget alert, retention, timeout/memory settings, and actual billing/API state remain operator checks. AI and Calendar calls remain disabled.

## 25. Audit status

`npm audit`: 29 total — 0 critical, 4 high, 24 moderate, 1 low.

## 26. Remaining vulnerabilities

High transitive findings remain in `brace-expansion`, `glob`, `js-yaml`, and frontend Firebase's `undici` path. Next is moderate through bundled PostCSS. No dependency was changed in COMM-WA-004.

## 27. Rollback validation

Rollback documentation was added. No deployed resource exists to roll back. Emergency order is to disable outbound, automatic replies, and pilot; then unsubscribe Meta if needed. Project deletion is not the first response.

## 28. Final feature-flag state

No staging tenant exists. Bootstrap defaults are safe: pilot disabled, automatic replies disabled, outbound disabled, AI disabled. Calendar is not configured.

## 29. First controlled business pilot decision

**NO-GO.** Infrastructure and Meta E2E evidence do not exist yet.

## 30. Exact manual steps pending

1. Review, commit, and push the COMM-WA-004 repository changes to `develop`; rerun with a clean tree.
2. Approve a Hosting strategy compatible with Next.js 15.5.18. None is currently configured.
3. In Firebase Console, create Firestore in confirmed `europe-west1` and enable Email/Password Auth only.
4. Configure the three Meta secrets interactively; never paste their values into chat or shell arguments.
5. Configure non-secret Functions and browser staging values without committing local environment files.
6. Pass the guarded release table, deploy rules/indexes/Functions incrementally, and then complete synthetic Auth and Meta E2E validation.

## 31. Recommended next block

**COMM-WA-004R — Staging Provisioning Remediation.** Resume from the committed clean baseline, approve/configure Hosting, verify Firestore/Auth and billing state, configure managed secrets, deploy incrementally, and execute the complete synthetic/Meta validation.

No production, `main`, AVA OS, customer data, real customer phone, OpenAI, Google Calendar, deploy, commit, or push action occurred.

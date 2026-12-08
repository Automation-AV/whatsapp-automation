# SEC-001F — Security regression and release readiness

Date: 2026-12-08  
Repository: `whatsapp-automation`  
Branch: `develop`  
Baseline/final reviewed commit: `3e8ab38`

## Decision summary

**Overall: PARTIAL.** The local remediation cycle is complete enough for controlled development and operational preparation, but staging and production authorization remain separate, gated decisions.

The existing architecture is preserved: Vercel hosts the frontend, Firebase Functions provide the application HTTP/backend surface, and Google Cloud provides runtime services such as Firestore and Secret Manager. Firebase Hosting is not introduced and its absence is not itself a blocker.

## Baseline and evolution

| Checkpoint | Root all | Root production | App all | App production | Critical |
|---|---:|---:|---:|---:|---:|
| SEC-001D-II | 45 | 15 | 27 | 16 | 0 |
| SEC-001E reference | 31 | 15 | 17 | 6 | 0 |
| SEC-001F | Not rerun by instruction | Not rerun | Not rerun | Not rerun | No critical reported |

No dependency, source, UI, rules, or deployment configuration was changed in SEC-001F.

## Local evidence

- Authentication and role/tenant checks: `functions/src/auth.ts`.
- Firestore tenant rules and server-managed write protection: `firestore.rules`.
- Meta HMAC validation and raw-body ordering: `functions/src/webhookSecurity.ts`, `functions/src/metaWebhookHandler.ts`, and `app/src/lib/whatsappWebhookContract.ts`.
- Server-only token resolution and least-privilege contract: `functions/src/integrationSecrets.ts`, `functions/src/secretManager.ts`, and `docs/security/WHATSAPP_SECRET_MANAGER_IAM.md`.
- Staging guards, HTTPS/CORS checks, project pinning, and raw-secret rejection: `scripts/staging-preflight.js`.
- Rollback order and deployment guard: `docs/staging/rollback.md`.
- Existing staging gaps and audit reference: `reports/COMM-WA-004.md`.

The declared automated baseline is 127/127 tests approved. No tests or installations were repeated in this review.

## Release readiness checklist

### Required before staging

- [ ] Configure and verify Google Cloud CLI/ADC with the approved operator identity.
- [ ] Verify `aut-whatsapp-staging`, billing, enabled APIs, `europe-west1`, and least-privilege IAM.
- [ ] Verify Firebase Email/Password Auth and remote Firestore rules with synthetic users.
- [ ] Configure the three Meta secrets interactively in Secret Manager; do not expose values.
- [ ] Configure non-secret staging values and pass `npm run staging:preflight`.
- [ ] Preserve and verify the existing Vercel frontend, Firebase Functions, and Google Cloud architecture; do not introduce Firebase Hosting.
- [ ] Authorize `app/src/app/api/whatsapp/webhook/route.ts` as the public webhook and verify the Firebase `whatsappWebhook` contract separately before real traffic.
- [ ] Run frontend browser smoke and visual validation for login, dashboard, CRM, conversations, subscriptions, and agents.
- [ ] Execute synthetic staging tests for tenant isolation, Embedded Signup, Coexistence, signed webhooks, idempotency, and sanitized failures.
- [ ] Inspect logs for correlation metadata and absence of credentials, authorization headers, raw bodies, and passwords.
- [ ] Validate Sharp/native dependencies on the actual deployment environment.
- [ ] Record rollback approver, monitoring owner, retention deadline, and release window.

### Required before commercial production

- [ ] Close all staging blockers and attach remote evidence to the release record.
- [ ] Confirm the authoritative webhook topology and exercise its rollback path.
- [ ] Confirm production IAM, secrets, CORS origins, rate/cost controls, and backup/restore ownership.
- [ ] Re-run final audits and regression gates on the exact release commit.
- [ ] Obtain explicit security, architecture, and release-manager approval.

## Independent decisions

| Decision | Result | Reason |
|---|---|---|
| Close SEC-001 | **CONDITIONAL** | Local remediation is complete; final documentary review and evidence acceptance remain pending. |
| Continue functional development | **GO** | Local controls, tests, rules, and rollback documentation support continued development with AI/outbound disabled. |
| Operational staging preparation | **GO** | The repository and existing Vercel/Firebase/Google Cloud architecture are ready for the next guarded preparation block. |
| Staging deployment | **PENDING PREFLIGHT** | Auth, Firestore, IAM, secrets, CORS, authorized webhook, and external integration evidence must pass COMM-WA-005 preflight. |
| Proceed to commercial production | **NO-GO** | No complete remote staging rehearsal or approved production evidence. |

## Documentation and ownership

This report and [SEC-001F-RISK-REGISTER.md](./SEC-001F-RISK-REGISTER.md) are new, unlocked records under `reports/`. Existing staging/security runbooks remain unchanged. Operational validations move to **COMM-WA-005 — Staging & Commercial Readiness**. Security owns residual-risk acceptance; Architecture owns the existing Vercel/Firebase/Google Cloud topology and authorized webhook; Cloud owner owns IAM/ADC; Release Manager owns staging evidence and final authorization.


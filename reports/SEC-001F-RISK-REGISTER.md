# SEC-001F — Residual risk register

Date: 2026-12-08  
Repository: `whatsapp-automation`  
Branch: `develop`  
Baseline: `3e8ab38`  
Reference closure: SEC-001A/B/C/D-I/D-II/E

## Risk matrix

| Area | Severity | Runtime / reachability | Evidence and mitigation | Classification | Owner / acceptance |
|---|---|---|---|---|---|
| OpenAI 5.23.2 / Zod 3.25.76 | Medium | OpenAI is server-side in `functions/src/openai.ts`; reachable only through agent functionality. AI is disabled by default and staging secrets are unconfigured. | Server-only API key construction; sanitized provider errors; AI flag remains false. The deferral is valid only while AI remains effectively disabled. Reassess before enabling AI. | DEFERRED | Security owner accepts only with AI disabled; product owner must authorize any OpenAI 6/7 or Zod 4 migration. |
| Firebase Web SDK 11.10.0 / Firestore gRPC path | Medium | Browser runtime; external users can reach Auth and Firestore APIs. | Firebase config is public-by-design; Firestore rules deny unauthenticated, cross-tenant, and client writes to server-managed data. Local rules/security tests pass. Remote Auth, rules, and browser smoke evidence are absent. | MITIGATION REQUIRED | Release manager requires staging Auth, rules, tenant, and browser evidence. |
| Next.js 15.5.29 / PostCSS transitives | Medium | Next is production runtime; PostCSS is primarily build-time, but effective exposure depends on the deployed artifact. | Next baseline is preserved; no Next 16 migration or overrides. Previous audit identifies PostCSS exposure as non-critical. Rebuild, artifact inspection, and scan must verify whether the vulnerable path ships. | MITIGATION REQUIRED | Build/release owner verifies the deployable artifact before accepting residual risk. |
| Firebase Admin 12.7.0 / Google Cloud transitives | High aggregate, no critical | Deployed Functions runtime; attacker influence is constrained by authenticated handlers, tenant checks, validation, and server-side provider calls. | Firebase Admin is pinned at 12.7.0; Secret Manager references are server-only; IAM contract is least privilege; local security tests pass. Remote IAM, secrets, Functions, and logs are unverified. | MITIGATION REQUIRED | Cloud owner verifies IAM bindings, secret access, logs, and staging smoke tests. |
| Firebase CLI / gcloud / Vercel CLI | Low–Medium | CLI availability is an operator prerequisite, not an application runtime exposure. | Tools support authentication, IAM inspection, preflight, and deployment; their presence alone does not grant authorization or prove IAM, project, hosting, or release readiness. | DEV ONLY | Cloud and release owners separately verify identity, authorization, IAM, project, and deployment gates. |
| Webhook public topology | High | The authorized public webhook is the existing Vercel frontend route `app/src/app/api/whatsapp/webhook/route.ts`; Firebase `whatsappWebhook` remains a separate backend pipeline. | Existing contracts and tests distinguish both pipelines. Before real traffic, the architecture owner must verify both contracts and explicitly authorize only the public route; no Firebase Hosting is introduced. | BLOCKER | Architecture/release owners record the authorized callback, verify GET/HMAC/ack/idempotency behavior for both pipelines, and test rollback. |
| Remote Firebase Auth, Firestore, IAM, Meta, CORS | High | Directly determines production security and data isolation. | Preflight validates configuration shape and rejects raw secrets; remote resources and authenticated behavior have no current evidence. | BLOCKER | Release manager requires staging evidence before production authorization. |

## Acceptance conditions

- No critical vulnerabilities in root or app production audits.
- 127/127 automated tests remain green on the release commit.
- Staging project, Auth provider, Firestore location/rules, IAM, Secret Manager bindings, CORS origins, and Functions region are evidenced.
- The existing Vercel route is explicitly authorized as the public webhook; the Firebase Function is tested separately and is not treated as the public callback. No Firebase Hosting migration is required.
- AI, automatic replies, outbound messaging, and Calendar remain disabled unless separately approved.
- A rollback approver, monitoring owner, retention deadline, and synthetic test identities are recorded.


# Pilot data model

All tenant data is keyed by a server-resolved `companyId`. The webhook never accepts a company identifier from Meta message content or an HTTP body.

## Documents

- `users/{uid}`: server-created profile with immutable client-side `companyId` and `role`. Pilot administrators use `owner` or `admin`.
- `companies/{companyId}`: non-secret company settings and integrations. `integrations.whatsapp` may contain only `enabled` and the Meta Phone Number ID needed for tenant routing. It must not contain tokens or app secrets.
- `companies/{companyId}/pilot/config`: `pilotEnabled`, `whatsappEnabled`, `outboundEnabled`, `automaticRepliesEnabled`, `aiRepliesEnabled`, and `activationState`. Every flag defaults to false.
- `companies/{companyId}/whatsappThreads/{contactId}`: tenant-scoped conversation summary.
- `companies/{companyId}/whatsappThreads/{contactId}/messages/{providerMessageId}`: sanitized inbound/outbound content, provider status, processing state, and non-secret audit metadata.
- `webhookMessages/{providerMessageId}`: server-only idempotency marker containing `companyId` and receipt time.
- `whatsappEmbeddedSignupSessions/{stateHash}`: server-only, single-use Embedded Signup session containing only hashes, caller/company binding, status, non-sensitive Meta identifiers, and `expiresAt`. Raw state, nonce, authorization codes, and tokens are never stored.
- `whatsappEmbeddedSignupRateLimits/{callerCompanyHash}`: server-only rate-limit window for Embedded Signup starts. Expired windows and sessions are rejected logically; scheduled deletion remains intentionally out of scope.
- `companies/{companyId}/auditLogs/{id}`: server-written security and administrative audit events.

Credential values live only in server-managed runtime secrets. The client-denied `integrationSecrets/{companyId}` document may contain the opaque `whatsapp.tokenSecretRef` used by server code, but never an access token, app secret, OAuth code, or other credential value.

## Isolation and activation

Firestore rules require the authenticated profile company to equal the document company. Clients cannot change roles, company assignments, integration configuration, pilot flags, subscriptions, messages, idempotency markers, or audit logs. Outbound requires all of `pilotEnabled`, `whatsappEnabled`, and `outboundEnabled`; automatic acknowledgement additionally requires `automaticRepliesEnabled`. AI replies remain out of scope and disabled.

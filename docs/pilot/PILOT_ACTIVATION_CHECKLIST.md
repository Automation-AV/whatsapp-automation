# Controlled WhatsApp Pilot — Activation Checklist

Do not connect the Meta test number until every required gate is checked with evidence.

## Environment and cost gates

- [ ] Dedicated staging Firebase project created; project ID recorded outside source control.
- [ ] `development`, `staging`, and `production` aliases reviewed; staging alias points only to staging.
- [ ] Billing implications for Next.js Hosting/framework support and Functions deployment reviewed and accepted.
- [ ] Staging URLs, public Firebase web configuration, region, Meta App ID, WABA ID, and test phone-number ID configured.
- [ ] Managed secrets configured for `META_WEBHOOK_VERIFY_TOKEN`, `META_APP_SECRET`, and the tenant WhatsApp access token.
- [ ] No production identifier, real credential, or real customer data exists in source control.

## Automated validation gates

- [ ] `npm ci` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm run build` passes.
- [ ] `npm test` passes, including COMM-WA-002 security and COMM-WA-003 pilot tests.
- [ ] `npm run test:rules` passes against the local Firestore emulator.
- [ ] Invalid Meta signature test passes.
- [ ] Duplicate message test proves one persisted/processed result.

## Bootstrap and provider gates

- [ ] One test owner registered and secure onboarding completed.
- [ ] Owner profile, company, and disabled pilot configuration verified server-side.
- [ ] Staging bootstrap executed with `APP_ENV=staging`; outbound remains disabled afterward.
- [ ] Test phone-number ID maps to exactly one company.
- [ ] Meta GET webhook verification succeeds.
- [ ] Signed inbound text message persists under the mapped tenant.
- [ ] Unknown phone-number ID is rejected/skipped without persistence.
- [ ] Conversation appears only to authorized same-tenant staff.

## Controlled reply and emergency gates

- [ ] Enable `pilotEnabled`, `whatsappEnabled`, `outboundEnabled`, and `automaticRepliesEnabled` only for the test window.
- [ ] Deterministic acknowledgement succeeds; `aiRepliesEnabled` remains false.
- [ ] Provider failure produces sanitized logs and no credential exposure.
- [ ] Emergency disable tested: outbound and automatic flags false, no later outbound attempt.
- [ ] Staging token rotation/revocation tested or rehearsed.

## Operational and privacy gates

- [ ] Structured logs reviewed for all required pilot events and absence of message bodies/secrets.
- [ ] [Privacy checklist](./PRIVACY_CHECKLIST.md) reviewed and assigned.
- [ ] [Rollback runbook](./ROLLBACK_RUNBOOK.md) rehearsed by the technical owner.
- [ ] Retention/deletion date, support owner, incident owner, and rollback approver recorded.
- [ ] Final go/no-go approval recorded for one Meta test number only.

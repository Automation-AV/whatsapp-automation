# Controlled WhatsApp Pilot — Privacy Checklist

This engineering checklist is not legal advice. It applies only to the controlled staging pilot.

## Data collected

- Meta provider message ID for deduplication and status correlation.
- Test phone-number ID used to resolve the tenant.
- External test-contact identifier required to group the conversation.
- Direction, message type, sanitized text, timestamps, status, processing state, and non-secret audit metadata.
- Minimal failure codes/statuses; never access tokens, app secrets, authorization headers, or raw provider errors.

## Purpose and access

- Store only what is needed to verify receipt, controlled response, support, audit, and recovery.
- Restrict conversation access to authenticated staff in the same tenant.
- Restrict pilot configuration to server/Admin SDK operations. Owner/admin may read status but clients cannot write it.
- Do not use sensitive, medical, legal, financial, payment, credential, or real customer data in initial staging tests.

## Before activation

- [ ] Test participants have received a clear staging notice and consented to the test.
- [ ] A technical owner and privacy contact are named.
- [ ] Test contacts and permitted scenarios are documented.
- [ ] Retention is set to a recommended maximum of 30 days for staging message content.
- [ ] Deletion responsibility and execution date are assigned.
- [ ] Logs have been reviewed to confirm that message bodies and secrets are absent.
- [ ] No production Meta number, production Firebase project, or real customer dataset is connected.

## Disable and deletion

1. Set `automaticRepliesEnabled`, `outboundEnabled`, `whatsappEnabled`, and `pilotEnabled` to `false` in `companies/{companyId}/pilot/config` using an authorized Admin SDK/Console session.
2. Revoke the Meta access token and disconnect or replace the webhook when required.
3. Export only if the approved pilot record requires preservation.
4. Delete the pilot company's `whatsappThreads` documents and nested `messages`, then its `webhookMessages` markers using an authorized administrative process. Handle server-managed credentials separately.
5. Record who performed deletion, when it occurred, and the verification result without copying message content.

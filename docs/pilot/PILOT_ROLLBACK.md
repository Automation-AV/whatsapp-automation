# Pilot rollback

## Emergency stop

1. Set `automaticRepliesEnabled=false`, `aiRepliesEnabled=false`, and `outboundEnabled=false` for the affected tenant.
2. Set `whatsappEnabled=false` and `pilotEnabled=false`; record the disable timestamp and operator.
3. Verify no `whatsapp_outbound_attempt` occurs after that timestamp. A signed inbound test may still be recorded, but must be logged as skipped.
4. If containment is required, disconnect the Meta webhook and rotate/revoke Meta credentials in the approved server-side secret store.

## Software and data rollback

Redeploy only a recorded, reviewed prior revision; never deploy an unreviewed working tree. Restore Firestore rules before reopening traffic if access controls changed. Do not manually modify Cloud Run.

Choose and record one data outcome. For preservation, keep the tenant disabled and access restricted until the retention deadline. For deletion, use an authorized recursive administrative process for threads/messages, company-owned idempotency markers, and in-scope audit entries; verify nested subcollections were removed. Credentials are rotated or destroyed in the server secret store, never in Firestore.

Rollback is complete only when all pilot flags are false, no new outbound attempts exist, the provider connection state is documented, the active application/function revisions are recorded, and the preservation/deletion decision has an independent verifier.

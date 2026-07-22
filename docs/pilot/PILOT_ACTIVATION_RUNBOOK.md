# Pilot activation runbook

This runbook activates one reviewed staging tenant only. Do not use production or real customer data.

## Before the window

1. Record the approved commit, staging project, Functions region, App Hosting URL, operator, rollback approver, and test window.
2. Run clean installs, builds, typechecks, tests, Firestore rules tests, diff check, and secret scan.
3. Confirm Meta GET verification and POST signature rejection/acceptance in staging without logging request bodies.
4. Confirm the Phone Number ID maps to exactly one company. Ambiguous or unknown mappings must produce no persistence or outbound call.
5. Confirm server-managed Meta credentials exist and no credential is stored in Firestore.
6. Verify the tenant starts with every pilot flag false and `activationState=disabled`.

For local rehearsal, start the Firestore emulator and run `npm run bootstrap:pilot:local`. The script accepts only a localhost emulator and a `demo-*` project. It creates stable fictitious IDs, no Auth account, no provider identifiers, and no credentials; repeated runs are safe.

## Controlled activation

1. Connect only the approved Meta test number after all acceptance gates pass.
2. Set `pilotEnabled=true` and `whatsappEnabled=true`; keep `outboundEnabled=false`.
3. Send one signed inbound test and verify exactly one tenant-scoped message is stored.
4. For the bounded reply test, set `outboundEnabled=true` and `automaticRepliesEnabled=true`. Keep `aiRepliesEnabled=false`.
5. Send one approved test message and verify one deterministic acknowledgement and provider status.
6. Immediately return `automaticRepliesEnabled`, `outboundEnabled`, `whatsappEnabled`, and `pilotEnabled` to false when the window ends.

## Evidence

Capture timestamps and event names (`whatsapp_tenant_resolved`, `whatsapp_inbound_persisted`, `whatsapp_outbound_attempt`, success/failure) without message bodies, credentials, or authorization headers. A 500 webhook response is retriable; idempotency must prevent a second processing attempt.

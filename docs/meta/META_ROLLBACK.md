# Meta Cloud API rollback

1. Set `automaticRepliesEnabled=false`, `outboundEnabled=false`, `whatsappEnabled=false`, and `pilotEnabled=false` for the test tenant.
2. Confirm no new outbound-attempt metric occurs after the disable timestamp.
3. Remove or unsubscribe the staging callback in Meta when complete containment is required.
4. Revoke or rotate the test access token, app secret, and verify token in the approved server-managed secret store. Never place replacement values in Firestore or source control.
5. Restore only a recorded reviewed Function revision. Do not modify Cloud Run manually.
6. Preserve or recursively delete fictitious test conversations according to the pilot retention decision; verify nested message documents and idempotency markers.
7. Record operator, timestamps, active revisions, Meta subscription state, credential rotation state, and independent verification.

Rollback is complete only when all flags are false, outbound metrics stop, the callback/credential state is known, and no customer data or credentials remain in evidence.

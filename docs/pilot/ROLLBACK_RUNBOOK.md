# Controlled WhatsApp Pilot — Rollback and Emergency Stop

## Immediate emergency stop

1. In the staging Firebase Console, open `companies/{companyId}/pilot/config`.
2. Set `automaticRepliesEnabled=false` and `aiRepliesEnabled=false`.
3. Set `outboundEnabled=false`; this blocks deterministic and manual/tool outbound messages.
4. Set `whatsappEnabled=false` and `pilotEnabled=false` to disable the pilot tenant completely.
5. Send a signed inbound test webhook. Confirm it may still record inbound data but produces the structured `whatsapp_automatic_reply_skipped` log and no outbound attempt.
6. Search Functions logs for `whatsapp_outbound_attempt` after the disable timestamp. There must be none.

## Provider containment

1. In Meta for Developers, revoke or rotate the staging system-user/access token.
2. Remove the callback URL or change the subscription to a non-routable controlled staging endpoint.
3. If compromise is suspected, rotate the Meta app secret and webhook verify token as managed secrets.
4. Update credentials only in the approved server-side secret store. Never place tokens in Firestore, company documents, browser forms, or source control.

## Firebase rollback

1. Identify the last known-good Functions deployment: `firebase functions:log --project <staging-project-id>` and the deployment/release record in Google Cloud Console.
2. Redeploy the reviewed prior source revision with `firebase deploy --only functions --project <staging-project-id>`. Do not deploy from an unreviewed working tree.
3. For the approved frontend host, use that provider's release history to restore the reviewed prior build. Firebase Hosting is not configured in COMM-WA-003 because dynamic Next.js framework Hosting requires a separate billing/hosting decision.
4. Redeploy rules before application traffic if the rollback changes data access: `firebase deploy --only firestore:rules,firestore:indexes --project <staging-project-id>`.

## Data decision

- Preserve: restrict access, document the retention deadline, and keep the pilot disabled.
- Delete: recursively delete pilot conversation subcollections, message-ID markers belonging to the company, and audit entries covered by the approved deletion. Rotate or destroy server-managed credentials separately.
- Firestore Console document deletion does not automatically guarantee every nested subcollection is removed; use a verified recursive administrative deletion process.

## Verification

- [ ] All five pilot flags are false.
- [ ] Staging token is revoked or rotated.
- [ ] Meta webhook no longer targets the active function when full containment is required.
- [ ] No outbound attempts occur after disable time.
- [ ] Inbound behavior matches the chosen containment level.
- [ ] Functions and Hosting versions are recorded.
- [ ] Data preservation/deletion decision and verifier are recorded.

# Staging rollback

Emergency stop order:

1. Set `outboundEnabled=false`.
2. Set `automaticRepliesEnabled=false`.
3. Set `enabled=false` in `companies/{companyId}/pilot/config`.
4. Disconnect or unsubscribe the Meta staging webhook if message delivery continues.

Then assess targeted rollback:

- Functions: redeploy the last reviewed revision with `--only functions --project staging`.
- Rules: redeploy the last reviewed `firestore.rules` with `--only firestore:rules --project staging`.
- Indexes: deploy the reviewed index configuration; avoid deleting active indexes during an incident.
- Hosting: roll back through the selected Hosting service's release history once an approach exists.
- Secrets: rotate the affected Secret Manager version; do not print or export values.
- Synthetic tenant/user: disable access first, then remove only after evidence retention is agreed.
- Meta callback: unsubscribe message events or replace the callback in the Meta test application.

Every repository deployment must pass:

```bash
CONFIRM_STAGING_DEPLOY=aut-whatsapp-staging npm run staging:preflight
```

Do not delete the Firebase project as the first rollback action. Production, customer projects, AVA OS, and `main` are out of scope.

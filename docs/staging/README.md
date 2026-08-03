# WhatsApp Automation staging

The isolated Firebase project is `aut-whatsapp-staging`, with repository alias `staging`. It is restricted to synthetic pilot data. The confirmed Functions and Firestore location is `europe-west1`; do not change the Firestore location after database creation.

## Current deployment architecture

The repository can deploy Firestore rules, indexes, and first-generation Functions. Hosting is intentionally blocked: `firebase.json` has no Hosting target, the Next.js application is not configured for static export, and no approved framework-aware Hosting or App Hosting integration exists. Select and review a supported hosting approach before any Hosting deployment.

Authentication provider setup and Firestore database creation require operator confirmation in Firebase Console. Enable Email/Password only; anonymous and social providers are outside the pilot scope.

## Secrets

Functions bind these Secret Manager names explicitly:

- `META_ACCESS_TOKEN`
- `META_APP_SECRET`
- `META_WEBHOOK_VERIFY_TOKEN`

These names preserve the legacy integration and the application/webhook
secrets. `cloud_api` and `coexistence` access tokens use deterministic
per-company secrets through the server-only adapter and the separate
[least-privilege IAM contract](../security/WHATSAPP_SECRET_MANAGER_IAM.md).

Set values interactively and never pass them as command-line arguments:

```bash
npx firebase functions:secrets:set META_ACCESS_TOKEN --project staging
npx firebase functions:secrets:set META_APP_SECRET --project staging
npx firebase functions:secrets:set META_WEBHOOK_VERIFY_TOKEN --project staging
```

`META_APP_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `APP_ENV`, and `FUNCTIONS_REGION` are non-secret backend configuration. Firebase web configuration is public identification, but authorization remains enforced by Auth and Firestore rules.

## Guarded deployment

Deployment requires a clean `develop` branch and an exact, uncommitted confirmation value:

```bash
CONFIRM_STAGING_DEPLOY=aut-whatsapp-staging npm run staging:preflight
CONFIRM_STAGING_DEPLOY=aut-whatsapp-staging npm run staging:deploy -- firestore:rules
CONFIRM_STAGING_DEPLOY=aut-whatsapp-staging npm run staging:deploy -- firestore:indexes
CONFIRM_STAGING_DEPLOY=aut-whatsapp-staging npm run staging:deploy -- functions
```

Never run unrestricted `firebase deploy`. Hosting remains refused until its architecture is approved and configured.

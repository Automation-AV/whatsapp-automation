# WhatsApp Webhook Production Contract

## Public authoritative pipeline

The public production callback is:

```text
https://whatsapp-automation-steel.vercel.app/api/whatsapp/webhook
```

Vercel resolves that URL directly to the Next.js Route Handler at:

```text
app/src/app/api/whatsapp/webhook/route.ts
```

This Next.js handler is the authoritative public webhook pipeline. Changes
intended to affect the production callback must be evaluated and tested against
this route and its characterization suite.

## Cloud Functions webhook

The repository also exports a Firebase Cloud Function named
`whatsappWebhook` from `functions/src/index.ts`. It is a separate pipeline with
different persistence and tenant-resolution behavior.

The Cloud Function is not removed by WA-COEX-001. It must not be treated as the
handler behind the Vercel callback above, and modifying it alone does not change
the public production webhook contract.

Before consolidating or retiring either pipeline, complete a separate migration
plan that preserves the public URL, verification challenge, signature checks,
acknowledgment behavior, and rollback path.

## Frozen behavior

The characterization tests protect these current behaviors:

- A valid GET verification request returns the challenge with HTTP 200.
- An invalid verification token returns HTTP 403.
- A correctly signed POST is accepted.
- An invalid HMAC signature returns HTTP 401.
- Accepted text events receive HTTP 200 before asynchronous processing runs.
- Existing text messages are processed and replied to after acknowledgment.
- Events without messages are acknowledged with HTTP 200.
- Duplicate messages are acknowledged without scheduling a second reply.
- Malformed JSON returns HTTP 400 after signature validation.
- HMAC validation receives the exact raw request body.

Run the suite from the repository root:

```bash
npm --prefix app run test:webhook
```

These tests describe the current production contract. They do not implement
Embedded Signup, Facebook Login, OAuth, token persistence, or WhatsApp Business
App Coexistence.

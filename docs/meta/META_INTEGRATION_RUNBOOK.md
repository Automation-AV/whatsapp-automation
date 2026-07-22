# Meta Cloud API integration runbook

Use only the Meta-provided test number and approved test recipients. Never use customer credentials or customer data.

## Prerequisites

1. A reviewed commit is deployed to the staging Firebase project with the webhook Function in `europe-west1`.
2. Cloud Functions and required build/runtime APIs are enabled.
3. `META_ACCESS_TOKEN`, `META_APP_SECRET`, and `META_WEBHOOK_VERIFY_TOKEN` exist as server-managed secrets. Values must never be copied to Firestore, logs, fixtures, shell history, or documentation.
4. The non-secret test Phone Number ID maps to exactly one fictitious staging company.
5. All pilot flags start false; `aiRepliesEnabled` remains false.

## Connection

Configure the Function HTTPS URL as the Meta callback and subscribe only to the required WhatsApp fields. Complete GET verification, then send a signed test event. Confirm signature validation occurs against the raw body before parsing and that invalid signatures return 401.

Activate in stages: first `pilotEnabled` and `whatsappEnabled` for inbound-only testing; then a bounded window with `outboundEnabled` for operator-triggered text/template tests; finally enable `automaticRepliesEnabled` for one deterministic acknowledgement. Disable all flags after each window.

## Observation

Use structured events and `meta_metric` records. Required metrics are received count, sent count, errors, processing latency, and status updates. Logs may include tenant ID, provider message ID, type, outcome, duration, and bounded provider code/status; they must not include content, media, contact details, tokens, raw headers, or raw provider responses.

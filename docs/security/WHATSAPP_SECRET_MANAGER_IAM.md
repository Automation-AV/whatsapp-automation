# WhatsApp tenant tokens in Google Cloud Secret Manager

This document defines the least-privilege IAM contract for the server-only
WhatsApp token adapter. It is configuration guidance only: the repository does
not apply IAM policies, create cloud secrets, or deploy resources.

## Non-secret configuration

- `GCP_SECRET_MANAGER_PROJECT_ID`: the single authorized Google Cloud project.
- `WHATSAPP_TOKEN_SECRET_PREFIX`: the authorized secret prefix; the default is
  `ava-whatsapp-token`.
- `WHATSAPP_TOKEN_CACHE_TTL_MS`: in-memory cache lifetime from `0` (disabled) to
  `60000`; the default is `30000`.

The adapter accepts only references shaped as
`projects/PROJECT_ID/secrets/PREFIX-COMPANY_HASH/versions/latest`. The project,
prefix, deterministic company hash, and `latest` selector must all match. These
values are routing metadata, not credentials. Never place token values in an
environment file, command, Firestore document, log, HTTP response, or runbook.

## Runtime access identity

The Functions runtime that sends WhatsApp messages needs only:

- `secretmanager.versions.access`

Grant this permission only on the tenant token secrets. A secret-level binding
of `roles/secretmanager.secretAccessor` is suitable. If project-level binding is
operationally necessary, constrain it with an IAM Condition to resource names
under the configured `WHATSAPP_TOKEN_SECRET_PREFIX`; do not grant Secret Manager
Admin to the runtime identity.

Cloud API and Coexistence always resolve their access token through this path.
They never use `META_ACCESS_TOKEN`. `META_APP_SECRET` remains a separately
managed application secret because Meta app-secret proof is application-wide.
Legacy mode continues to use the existing global Functions secrets.

## Provisioning and rotation identity

Code that provisions or rotates a tenant token requires only:

- `secretmanager.secrets.get`
- `secretmanager.secrets.create`
- `secretmanager.versions.add`

Use a separate operator or service identity with a custom role containing these
permissions. Secret creation is authorized at project scope, so the adapter's
strict project, prefix, and company validation is also required. Do not grant
list, delete, destroy, disable, policy mutation, or broad
`roles/secretmanager.admin` permissions.

If the same trusted backend must both rotate and immediately validate a token,
add `secretmanager.versions.access` with the same resource restriction. Rotation
adds a new version to the deterministic secret and invalidates that reference's
local cache; it does not overwrite Firestore with a credential value.

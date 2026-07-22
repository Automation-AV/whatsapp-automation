# Pilot acceptance checklist

- [ ] GET verification accepts only the expected mode/token and returns the challenge.
- [ ] POST validation uses the raw body and rejects a missing or invalid `X-Hub-Signature-256` before payload processing.
- [ ] Unknown or ambiguous Phone Number IDs do not persist or send messages.
- [ ] Duplicate Meta message IDs are claimed once and do not persist or send twice.
- [ ] Inbound and outbound records remain under the server-resolved tenant.
- [ ] Cross-tenant client reads/writes fail in Firestore rules tests.
- [ ] `pilotEnabled=false` records inbound safely and prevents replies.
- [ ] `outboundEnabled=false` prevents every outbound path, including tools.
- [ ] The only enabled reply is deterministic; `aiRepliesEnabled=false`.
- [ ] Meta API failures expose only a bounded code/status and do not leak payloads or credentials.
- [ ] Logs are structured and contain no bodies, tokens, app secrets, or authorization headers.
- [ ] Firestore and fixtures contain no access tokens, app secrets, verify tokens, Phone Number ID, or WABA ID.
- [ ] The local bootstrap is emulator-only, fictitious, disabled, and idempotent.
- [ ] Clean install, build, lint, typecheck, tests, rules tests, diff check, and secret scan pass.
- [ ] Activation owner, monitoring owner, rollback approver, retention deadline, and test window are recorded.
- [ ] Rollback has been rehearsed before connecting Meta.

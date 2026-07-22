# Meta Cloud API acceptance

- [ ] Cloud Functions API is enabled and the reviewed webhook Function is deployed.
- [ ] The callback uses the staging Function and GET verification passes.
- [ ] The current Meta access token returns a successful Graph identity/configuration check.
- [ ] The test Phone Number ID maps to exactly one fictitious staging tenant.
- [ ] Real signed POST succeeds; invalid signature is rejected before payload handling.
- [ ] Text, image, audio, document, location, and contact inbound tests pass.
- [ ] Duplicate delivery and retry behavior have evidence.
- [ ] Outbound text and one approved test template pass.
- [ ] One deterministic reply passes while AI replies remain disabled.
- [ ] Sent/delivered/read/failed statuses are persisted when supplied.
- [ ] Invalid-token, permission, safe rate-limit simulation, and invalid-payload cases have sanitized evidence.
- [ ] Received, sent, error, latency, and status metrics are visible and contain no message content or secrets.
- [ ] Build, lint, typecheck, tests, rules tests, diff check, and secret scan pass.
- [ ] Rollback is rehearsed and all activation flags end false.

COMM-WA-006 is accepted only when every item has evidence from the official Meta test infrastructure. Local mocks alone are insufficient.

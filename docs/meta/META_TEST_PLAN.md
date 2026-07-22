# Meta Cloud API test plan

Record timestamp, reviewed revision, Function revision, test Phone Number ID reference, operator, and evidence link for every case. Redact contacts and provider identifiers in shared evidence.

## Webhook

- GET with correct mode/token returns the exact challenge; wrong or missing values return 403.
- POST signed with the real app secret is accepted; missing, malformed, or modified signatures return 401 before persistence.
- Re-deliver the same Meta message ID and prove one processing result.
- Force one safe processing failure and confirm HTTP 500 causes a Meta retry while idempotency prevents duplicate handling.

## Inbound matrix

Using only the Meta test number, send text, image, audio, document, location, and contact messages. Verify tenant resolution, message type, safe metadata, status and metric events. Media content is not downloaded in this block; only bounded provider metadata is stored.

## Outbound matrix

- Send a text with outbound enabled.
- Send an approved Meta test template using a valid name/language.
- Enable automatic replies for one message and verify the fixed acknowledgement.
- Confirm provider message IDs and `sent`, `delivered`, `read`, and `failed` status updates where Meta supplies them.

## Error matrix

- Invalid/expired token: expect OAuth failure, no secret in logs.
- Missing permission: use a deliberately restricted test token; do not modify the active credential.
- Rate limit: use Meta test tooling or a documented provider-generated test condition. Do not flood the API.
- Invalid payload: use a non-sensitive invalid template name or unsupported recipient in a controlled request and record the bounded error code/status.

Pass requires repeatable evidence for every row and no credentials or customer data in evidence.

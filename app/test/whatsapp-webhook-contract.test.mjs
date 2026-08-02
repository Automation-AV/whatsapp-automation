import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import { createWhatsAppWebhookHandlers } from "../src/lib/whatsappWebhookContract.ts";
import {
  extractWhatsAppWebhookMessages,
  isPossibleReplyLoop,
  maskWhatsAppIdentifier,
  providerTimestampToIso,
  verifyWebhookToken,
  verifyWhatsAppWebhookSignature,
} from "../src/lib/whatsappWebhook.ts";

const VERIFY_TOKEN = "test-verify-token";
const APP_SECRET = "test-app-secret";
const PHONE_NUMBER_ID = "test-phone-number-id";

function signatureFor(rawBody, appSecret = APP_SECRET) {
  return `sha256=${createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex")}`;
}

function signedPostRequest(rawBody, signature = signatureFor(rawBody)) {
  return new Request("https://example.test/api/whatsapp/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hub-signature-256": signature,
    },
    body: rawBody,
  });
}

function textEvent(messageId = "message-test") {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: {
                phone_number_id: PHONE_NUMBER_ID,
                display_phone_number: "business-number-test",
              },
              contacts: [
                {
                  wa_id: "contact-test",
                  profile: { name: "Test Contact" },
                },
              ],
              messages: [
                {
                  id: messageId,
                  from: "contact-test",
                  type: "text",
                  timestamp: "1700000000",
                  text: { body: "Test message" },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function createHarness(overrides = {}) {
  const calls = {
    claims: [],
    failed: [],
    logs: [],
    processed: [],
    rawBodiesVerified: [],
    replies: [],
    scheduled: [],
    sent: [],
  };
  const claimedMessageIds = new Set();

  const dependencies = {
    getVerifyToken: () => VERIFY_TOKEN,
    getAppSecret: () => APP_SECRET,
    getNodeEnvironment: () => "production",
    getOptionalConfiguredPhoneNumberId: () => PHONE_NUMBER_ID,
    getRequiredConfiguredPhoneNumberId: () => PHONE_NUMBER_ID,
    processIncomingMessage: (input) => {
      calls.processed.push(input);
      return { automatedReply: { text: "Test reply" } };
    },
    sendWhatsAppText: async (input) => {
      calls.sent.push(input);
      return { messageId: "provider-message-test", status: 200 };
    },
    messageStore: {
      claim: (message) => {
        calls.claims.push(message);

        if (claimedMessageIds.has(message.messageId)) {
          return false;
        }

        claimedMessageIds.add(message.messageId);
        return true;
      },
      markReply: (messageId, text) => {
        calls.replies.push({ messageId, text });
      },
      markSent: (messageId, providerMessageId) => {
        calls.sent.push({ messageId, providerMessageId });
      },
      markFailed: (messageId, code) => {
        calls.failed.push({ messageId, code });
      },
    },
    extractMessages: extractWhatsAppWebhookMessages,
    isPossibleReplyLoop,
    maskIdentifier: maskWhatsAppIdentifier,
    providerTimestampToIso,
    verifyToken: verifyWebhookToken,
    verifySignature: (rawBody, signature, appSecret) => {
      calls.rawBodiesVerified.push(rawBody);
      return verifyWhatsAppWebhookSignature(
        rawBody,
        signature,
        appSecret,
      );
    },
    summarizeError: () => ({ code: "TEST_PROCESSING_ERROR" }),
    schedule: (task) => {
      calls.scheduled.push(task);
    },
    logInfo: (event, metadata = {}) => {
      calls.logs.push({ level: "info", event, metadata });
    },
    logWarning: (event, metadata = {}) => {
      calls.logs.push({ level: "warning", event, metadata });
    },
    logError: (event, metadata = {}) => {
      calls.logs.push({ level: "error", event, metadata });
    },
    ...overrides,
  };

  return {
    calls,
    handlers: createWhatsAppWebhookHandlers(dependencies),
    async runScheduledTasks() {
      while (calls.scheduled.length > 0) {
        const task = calls.scheduled.shift();
        await task();
      }
    },
  };
}

test("GET returns the challenge for a valid verify token", async () => {
  const { handlers } = createHarness();
  const url = new URL("https://example.test/api/whatsapp/webhook");
  url.searchParams.set("hub.mode", "subscribe");
  url.searchParams.set("hub.verify_token", VERIFY_TOKEN);
  url.searchParams.set("hub.challenge", "challenge-test");

  const response = await handlers.GET(new Request(url));

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "challenge-test");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("GET rejects an invalid verify token", async () => {
  const { handlers } = createHarness();
  const url = new URL("https://example.test/api/whatsapp/webhook");
  url.searchParams.set("hub.mode", "subscribe");
  url.searchParams.set("hub.verify_token", "invalid-test-token");
  url.searchParams.set("hub.challenge", "challenge-test");

  const response = await handlers.GET(new Request(url));

  assert.equal(response.status, 403);
  assert.equal(await response.text(), "Verification failed");
});

test("POST accepts a valid HMAC signature", async () => {
  const { calls, handlers } = createHarness();
  const rawBody = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [],
  });

  const response = await handlers.POST(signedPostRequest(rawBody));

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "EVENT_RECEIVED");
  assert.equal(calls.rawBodiesVerified.length, 1);
});

test("POST rejects an invalid HMAC signature", async () => {
  const { calls, handlers } = createHarness();
  const rawBody = JSON.stringify(textEvent());
  const invalidSignature = `sha256=${"0".repeat(64)}`;

  const response = await handlers.POST(
    signedPostRequest(rawBody, invalidSignature),
  );

  assert.equal(response.status, 401);
  assert.equal(await response.text(), "Invalid signature");
  assert.equal(calls.claims.length, 0);
  assert.equal(calls.scheduled.length, 0);
});

test("POST acknowledges text events before asynchronous work runs", async () => {
  const { calls, handlers } = createHarness();
  const rawBody = JSON.stringify(textEvent());

  const response = await handlers.POST(signedPostRequest(rawBody));

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "EVENT_RECEIVED");
  assert.equal(calls.scheduled.length, 1);
  assert.equal(calls.processed.length, 0);
  assert.equal(calls.sent.length, 0);
});

test("POST processes the existing text event after acknowledgment", async () => {
  const harness = createHarness();
  const rawBody = JSON.stringify(textEvent());

  const response = await harness.handlers.POST(signedPostRequest(rawBody));
  await harness.runScheduledTasks();

  assert.equal(response.status, 200);
  assert.equal(harness.calls.processed.length, 1);
  assert.equal(harness.calls.processed[0].companyId, PHONE_NUMBER_ID);
  assert.equal(harness.calls.processed[0].text, "Test message");
  assert.equal(harness.calls.replies.length, 1);
  assert.equal(harness.calls.sent.length, 2);
});

test("POST acknowledges an event without messages", async () => {
  const { calls, handlers } = createHarness();
  const rawBody = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: { statuses: [] },
          },
        ],
      },
    ],
  });

  const response = await handlers.POST(signedPostRequest(rawBody));

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "EVENT_RECEIVED");
  assert.equal(calls.scheduled.length, 0);
});

test("POST acknowledges but does not reschedule a duplicate payload", async () => {
  const { calls, handlers } = createHarness();
  const rawBody = JSON.stringify(textEvent("duplicate-message-test"));

  const firstResponse = await handlers.POST(signedPostRequest(rawBody));
  const secondResponse = await handlers.POST(signedPostRequest(rawBody));

  assert.equal(firstResponse.status, 200);
  assert.equal(secondResponse.status, 200);
  assert.equal(calls.claims.length, 2);
  assert.equal(calls.scheduled.length, 1);
  assert.ok(
    calls.logs.some((entry) => entry.event === "duplicate_message_ignored"),
  );
});

test("POST rejects malformed JSON after validating its signature", async () => {
  const { calls, handlers } = createHarness();
  const rawBody = '{"object":';

  const response = await handlers.POST(signedPostRequest(rawBody));

  assert.equal(response.status, 400);
  assert.equal(await response.text(), "Invalid JSON");
  assert.equal(calls.rawBodiesVerified.length, 1);
  assert.equal(calls.scheduled.length, 0);
});

test("POST preserves the exact raw body used for HMAC validation", async () => {
  const { calls, handlers } = createHarness();
  const rawBody = [
    "{",
    '  "object": "whatsapp_business_account",',
    '  "entry": []',
    "}",
  ].join("\n");

  const response = await handlers.POST(signedPostRequest(rawBody));

  assert.equal(response.status, 200);
  assert.equal(calls.rawBodiesVerified[0], rawBody);
});

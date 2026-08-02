export interface WhatsAppContractMessage {
  id: string;
  from: string;
  type: string;
  text?: string;
  timestamp?: string;
  contactName?: string;
  phoneNumberId?: string;
  businessPhoneNumber?: string;
}

export interface WhatsAppMessageClaim {
  messageId: string;
  maskedSender: string;
  messageType: string;
  providerTimestamp?: string;
  inboundText: string;
}

export interface WhatsAppWebhookMessageStore {
  claim(message: WhatsAppMessageClaim): boolean;
  markReply(messageId: string, outboundText: string): void;
  markSent(messageId: string, providerMessageId?: string): void;
  markFailed(messageId: string, errorCode: string): void;
}

interface IncomingConversationInput {
  companyId: string;
  channel: "whatsapp";
  contact: {
    id: string;
    phone: string;
    name?: string;
  };
  text: string;
  metadata: Record<string, unknown>;
}

interface ConversationResult {
  automatedReply: {
    text: string;
  };
}

interface SendTextResult {
  messageId?: string;
  status: number;
}

interface ErrorSummary {
  code: string;
  status?: number;
}

type LogMetadata = Record<
  string,
  string | number | boolean | undefined
>;

export interface WhatsAppWebhookContractDependencies {
  getVerifyToken(): string | undefined;
  getAppSecret(): string | undefined;
  getNodeEnvironment(): string | undefined;
  getOptionalConfiguredPhoneNumberId(): string | undefined;
  getRequiredConfiguredPhoneNumberId(): string;
  processIncomingMessage(
    input: IncomingConversationInput,
  ): ConversationResult;
  sendWhatsAppText(input: {
    to: string;
    text: string;
  }): Promise<SendTextResult>;
  messageStore: WhatsAppWebhookMessageStore;
  extractMessages(
    payload: Record<string, unknown>,
  ): WhatsAppContractMessage[];
  isPossibleReplyLoop(message: WhatsAppContractMessage): boolean;
  maskIdentifier(value: string): string;
  providerTimestampToIso(
    timestamp: string | undefined,
  ): string | undefined;
  verifyToken(
    suppliedToken: string | null,
    expectedToken: string,
  ): boolean;
  verifySignature(
    rawBody: string,
    signature: string | null,
    appSecret: string,
  ): boolean;
  summarizeError(error: unknown): ErrorSummary;
  schedule(task: () => Promise<void>): void;
  logInfo(event: string, metadata?: LogMetadata): void;
  logWarning(event: string, metadata?: LogMetadata): void;
  logError(event: string, metadata?: LogMetadata): void;
}

function webhookResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function belongsToConfiguredNumber(
  message: WhatsAppContractMessage,
  configuredPhoneNumberId: string | undefined,
): boolean {
  return (
    !message.phoneNumberId ||
    !configuredPhoneNumberId ||
    message.phoneNumberId === configuredPhoneNumberId
  );
}

export function createWhatsAppWebhookHandlers(
  dependencies: WhatsAppWebhookContractDependencies,
) {
  async function processTextMessage(
    message: WhatsAppContractMessage,
  ): Promise<void> {
    const maskedSender = dependencies.maskIdentifier(message.from);

    try {
      const phoneNumberId =
        message.phoneNumberId ??
        dependencies.getRequiredConfiguredPhoneNumberId();
      const result = dependencies.processIncomingMessage({
        companyId: phoneNumberId,
        channel: "whatsapp",
        contact: {
          id: message.from,
          phone: message.from,
          ...(message.contactName ? { name: message.contactName } : {}),
        },
        text: message.text ?? "",
        metadata: {
          provider: "whatsapp-cloud-api",
          providerMessageId: message.id,
          ...(message.timestamp
            ? { providerTimestamp: message.timestamp }
            : {}),
          ...(dependencies.providerTimestampToIso(message.timestamp)
            ? {
                providerReceivedAt:
                  dependencies.providerTimestampToIso(message.timestamp),
              }
            : {}),
        },
      });

      dependencies.messageStore.markReply(
        message.id,
        result.automatedReply.text,
      );

      const sentMessage = await dependencies.sendWhatsAppText({
        to: message.from,
        text: result.automatedReply.text,
      });

      dependencies.messageStore.markSent(
        message.id,
        sentMessage.messageId,
      );
      dependencies.logInfo("response_sent", {
        messageId: message.id,
        sender: maskedSender,
        providerMessageId: sentMessage.messageId,
      });
    } catch (error) {
      const summary = dependencies.summarizeError(error);
      dependencies.messageStore.markFailed(message.id, summary.code);
      dependencies.logError("message_processing_failed", {
        messageId: message.id,
        sender: maskedSender,
        code: summary.code,
        status: summary.status,
      });
    }
  }

  async function GET(request: Request): Promise<Response> {
    const verifyToken = dependencies.getVerifyToken()?.trim();

    if (!verifyToken) {
      dependencies.logError("verification_configuration_missing", {
        code: "WHATSAPP_VERIFY_TOKEN_MISSING",
      });
      return webhookResponse("Webhook not configured", 500);
    }

    const url = new URL(request.url);
    const mode = url.searchParams.get("hub.mode");
    const suppliedToken = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");

    if (
      mode === "subscribe" &&
      challenge &&
      dependencies.verifyToken(suppliedToken, verifyToken)
    ) {
      dependencies.logInfo("webhook_verified");
      return webhookResponse(challenge, 200);
    }

    dependencies.logWarning("webhook_verification_rejected");
    return webhookResponse("Verification failed", 403);
  }

  async function POST(request: Request): Promise<Response> {
    let rawBody: string;

    try {
      rawBody = await request.text();
    } catch {
      return webhookResponse("Invalid request body", 400);
    }

    const appSecret = dependencies.getAppSecret()?.trim();

    if (
      appSecret &&
      !dependencies.verifySignature(
        rawBody,
        request.headers.get("x-hub-signature-256"),
        appSecret,
      )
    ) {
      dependencies.logWarning("webhook_signature_rejected");
      return webhookResponse("Invalid signature", 401);
    }

    if (!appSecret) {
      if (dependencies.getNodeEnvironment() === "production") {
        dependencies.logError("signature_configuration_missing", {
          code: "WHATSAPP_APP_SECRET_MISSING",
        });
        return webhookResponse("Webhook not configured", 503);
      }

      dependencies.logWarning("signature_verification_skipped", {
        environment: dependencies.getNodeEnvironment(),
      });
    }

    let payload: unknown;

    try {
      payload = JSON.parse(rawBody);
    } catch {
      return webhookResponse("Invalid JSON", 400);
    }

    if (!isRecord(payload)) {
      return webhookResponse("Invalid payload", 400);
    }

    if (payload.object !== "whatsapp_business_account") {
      dependencies.logInfo("event_ignored", { reason: "unrelated_object" });
      return webhookResponse("EVENT_IGNORED", 200);
    }

    const messages = dependencies.extractMessages(payload);

    if (messages.length === 0) {
      dependencies.logInfo("event_ignored", {
        reason: "no_incoming_messages",
      });
      return webhookResponse("EVENT_RECEIVED", 200);
    }

    const configuredPhoneNumberId =
      dependencies.getOptionalConfiguredPhoneNumberId()?.trim();
    const acceptedMessages: WhatsAppContractMessage[] = [];

    for (const message of messages) {
      const maskedSender = dependencies.maskIdentifier(message.from);
      dependencies.logInfo("message_received", {
        messageId: message.id,
        type: message.type,
        sender: maskedSender,
      });

      if (message.type !== "text" || !message.text) {
        dependencies.logInfo("message_ignored", {
          messageId: message.id,
          type: message.type,
          reason: "unsupported_or_empty",
        });
        continue;
      }

      if (!belongsToConfiguredNumber(message, configuredPhoneNumberId)) {
        dependencies.logWarning("message_ignored", {
          messageId: message.id,
          reason: "phone_number_id_mismatch",
        });
        continue;
      }

      if (dependencies.isPossibleReplyLoop(message)) {
        dependencies.logWarning("message_ignored", {
          messageId: message.id,
          reason: "possible_reply_loop",
        });
        continue;
      }

      const claimed = dependencies.messageStore.claim({
        messageId: message.id,
        maskedSender,
        messageType: message.type,
        ...(message.timestamp
          ? { providerTimestamp: message.timestamp }
          : {}),
        inboundText: message.text,
      });

      if (!claimed) {
        dependencies.logInfo("duplicate_message_ignored", {
          messageId: message.id,
          sender: maskedSender,
        });
        continue;
      }

      acceptedMessages.push(message);
    }

    if (acceptedMessages.length > 0) {
      dependencies.schedule(async () => {
        for (const message of acceptedMessages) {
          await processTextMessage(message);
        }
      });
    }

    return webhookResponse("EVENT_RECEIVED", 200);
  }

  return { GET, POST };
}

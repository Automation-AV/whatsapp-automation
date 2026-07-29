import { after } from "next/server";
import { processIncomingMessage } from "@/lib/conversationEngine";
import {
  getConfiguredWhatsAppPhoneNumberId,
  sendWhatsAppText,
  WhatsAppApiError,
  WhatsAppConfigurationError,
} from "@/lib/whatsapp";
import { whatsappMessageStore } from "@/lib/whatsappMessageStore";
import {
  extractWhatsAppWebhookMessages,
  isPossibleReplyLoop,
  isRecord,
  maskWhatsAppIdentifier,
  providerTimestampToIso,
  verifyWebhookToken,
  verifyWhatsAppWebhookSignature,
  type WhatsAppWebhookMessage,
} from "@/lib/whatsappWebhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LogMetadata = Record<
  string,
  string | number | boolean | undefined
>;

function webhookResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function logInfo(event: string, metadata: LogMetadata = {}): void {
  console.info(`[whatsapp-webhook] ${event}`, metadata);
}

function logWarning(event: string, metadata: LogMetadata = {}): void {
  console.warn(`[whatsapp-webhook] ${event}`, metadata);
}

function logError(event: string, metadata: LogMetadata = {}): void {
  console.error(`[whatsapp-webhook] ${event}`, metadata);
}

function summarizeError(error: unknown): {
  code: string;
  status?: number;
} {
  if (error instanceof WhatsAppApiError) {
    return {
      code: error.code,
      ...(error.status ? { status: error.status } : {}),
    };
  }

  if (error instanceof WhatsAppConfigurationError) {
    return { code: error.code };
  }

  return { code: "WHATSAPP_MESSAGE_PROCESSING_FAILED" };
}

function belongsToConfiguredNumber(
  message: WhatsAppWebhookMessage,
  configuredPhoneNumberId: string | undefined,
): boolean {
  return (
    !message.phoneNumberId ||
    !configuredPhoneNumberId ||
    message.phoneNumberId === configuredPhoneNumberId
  );
}

async function processTextMessage(
  message: WhatsAppWebhookMessage,
): Promise<void> {
  const maskedSender = maskWhatsAppIdentifier(message.from);

  try {
    const phoneNumberId =
      message.phoneNumberId ?? getConfiguredWhatsAppPhoneNumberId();
    const result = processIncomingMessage({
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
        ...(providerTimestampToIso(message.timestamp)
          ? {
              providerReceivedAt: providerTimestampToIso(
                message.timestamp,
              ),
            }
          : {}),
      },
    });

    whatsappMessageStore.markReply(
      message.id,
      result.automatedReply.text,
    );

    const sentMessage = await sendWhatsAppText({
      to: message.from,
      text: result.automatedReply.text,
    });

    whatsappMessageStore.markSent(
      message.id,
      sentMessage.messageId,
    );
    logInfo("response_sent", {
      messageId: message.id,
      sender: maskedSender,
      providerMessageId: sentMessage.messageId,
    });
  } catch (error) {
    const summary = summarizeError(error);
    whatsappMessageStore.markFailed(message.id, summary.code);
    logError("message_processing_failed", {
      messageId: message.id,
      sender: maskedSender,
      code: summary.code,
      status: summary.status,
    });
  }
}

export async function GET(request: Request): Promise<Response> {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim();

  if (!verifyToken) {
    logError("verification_configuration_missing", {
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
    verifyWebhookToken(suppliedToken, verifyToken)
  ) {
    logInfo("webhook_verified");
    return webhookResponse(challenge, 200);
  }

  logWarning("webhook_verification_rejected");
  return webhookResponse("Verification failed", 403);
}

export async function POST(request: Request): Promise<Response> {
  let rawBody: string;

  try {
    rawBody = await request.text();
  } catch {
    return webhookResponse("Invalid request body", 400);
  }

  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();

  if (
    appSecret &&
    !verifyWhatsAppWebhookSignature(
      rawBody,
      request.headers.get("x-hub-signature-256"),
      appSecret,
    )
  ) {
    logWarning("webhook_signature_rejected");
    return webhookResponse("Invalid signature", 401);
  }

  if (!appSecret) {
    if (process.env.NODE_ENV === "production") {
      logError("signature_configuration_missing", {
        code: "WHATSAPP_APP_SECRET_MISSING",
      });
      return webhookResponse("Webhook not configured", 503);
    }

    logWarning("signature_verification_skipped", {
      environment: process.env.NODE_ENV,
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
    logInfo("event_ignored", { reason: "unrelated_object" });
    return webhookResponse("EVENT_IGNORED", 200);
  }

  const messages = extractWhatsAppWebhookMessages(payload);

  if (messages.length === 0) {
    logInfo("event_ignored", { reason: "no_incoming_messages" });
    return webhookResponse("EVENT_RECEIVED", 200);
  }

  const configuredPhoneNumberId =
    process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const acceptedMessages: WhatsAppWebhookMessage[] = [];

  for (const message of messages) {
    const maskedSender = maskWhatsAppIdentifier(message.from);
    logInfo("message_received", {
      messageId: message.id,
      type: message.type,
      sender: maskedSender,
    });

    if (message.type !== "text" || !message.text) {
      logInfo("message_ignored", {
        messageId: message.id,
        type: message.type,
        reason: "unsupported_or_empty",
      });
      continue;
    }

    if (
      !belongsToConfiguredNumber(message, configuredPhoneNumberId)
    ) {
      logWarning("message_ignored", {
        messageId: message.id,
        reason: "phone_number_id_mismatch",
      });
      continue;
    }

    if (isPossibleReplyLoop(message)) {
      logWarning("message_ignored", {
        messageId: message.id,
        reason: "possible_reply_loop",
      });
      continue;
    }

    const claimed = whatsappMessageStore.claim({
      messageId: message.id,
      maskedSender,
      messageType: message.type,
      ...(message.timestamp
        ? { providerTimestamp: message.timestamp }
        : {}),
      inboundText: message.text,
    });

    if (!claimed) {
      logInfo("duplicate_message_ignored", {
        messageId: message.id,
        sender: maskedSender,
      });
      continue;
    }

    acceptedMessages.push(message);
  }

  if (acceptedMessages.length > 0) {
    after(async () => {
      for (const message of acceptedMessages) {
        await processTextMessage(message);
      }
    });
  }

  return webhookResponse("EVENT_RECEIVED", 200);
}
